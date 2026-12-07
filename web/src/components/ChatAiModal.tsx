import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Database,
  Download,
  HeartPulse,
  Home,
  Info,
  Leaf,
  MessageCircle,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  Utensils,
  X
} from 'lucide-react';
import type { ChatMessage, ExternalFoodRecord, FoodPost } from '../types';
import { AI_ACTION_CREDIT_COST } from '../lib/supabase';

type FoodInfoTab = 'composition' | 'ingredients' | 'diseases' | 'chat' | 'data';
type ResearchTab = Exclude<FoodInfoTab, 'chat' | 'data'>;
type ConversationTab = Exclude<FoodInfoTab, 'chat'>;
type ChatHistoryTurn = { role: 'user' | 'assistant'; content: string };
const conversationTabTitles: Record<ConversationTab, string> = {
  composition: 'Composição',
  ingredients: 'Ingredientes',
  diseases: 'Doenças relacionadas',
  data: 'Dados da API'
};
const conversationTabPlaceholders: Record<ConversationTab, string> = {
  composition: 'Pergunte sobre a composição...',
  ingredients: 'Pergunte sobre nutrição, ingredientes ou preparo...',
  diseases: 'Pergunte sobre alergias e condições...',
  data: 'Pergunte sobre os dados e a fonte...'
};

interface ChatAiModalProps {
  messages: ChatMessage[];
  isThinking: boolean;
  foodPost: FoodPost | null;
  onSendMessage: (
    text: string,
    imageInput?: File | string | null,
    foodPost?: FoodPost | null
  ) => Promise<boolean>;
  onAskFoodChat: (
    post: FoodPost,
    question: string,
    factsContext: string,
    imageInput?: File | string | null,
    conversationHistory?: ChatHistoryTurn[]
  ) => Promise<ChatMessage>;
  onLoadFoodData: (post: FoodPost, retry?: boolean) => Promise<ExternalFoodRecord[] | null>;
  onRemoveFoodContext: () => void;
  initialTab?: FoodInfoTab;
  autoResearchOnOpen?: boolean;
  autoDownloadReportRequestId?: number;
  onNavigateTab: (tab: 'feed' | 'explore' | 'meals' | 'profile') => void;
  onClose: () => void;
}

export const ChatAiModal: React.FC<ChatAiModalProps> = ({
  messages,
  isThinking,
  foodPost,
  onSendMessage,
  onAskFoodChat,
  onLoadFoodData,
  onRemoveFoodContext,
  initialTab = 'chat',
  autoResearchOnOpen = true,
  autoDownloadReportRequestId = 0,
  onNavigateTab,
  onClose
}) => {
  const [draft, setDraft] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FoodInfoTab>('chat');
  const [researchResults, setResearchResults] = useState<Partial<Record<ResearchTab, ChatMessage>>>({});
  const [researchLoading, setResearchLoading] = useState<Partial<Record<ResearchTab, boolean>>>({});
  const [researchErrors, setResearchErrors] = useState<Partial<Record<ResearchTab, string>>>({});
  const [tabDrafts, setTabDrafts] = useState<Partial<Record<ConversationTab, string>>>({});
  const [tabConversations, setTabConversations] = useState<Partial<Record<ConversationTab, ChatMessage[]>>>({});
  const [tabConversationLoading, setTabConversationLoading] = useState<Partial<Record<ConversationTab, boolean>>>({});
  const [tabConversationErrors, setTabConversationErrors] = useState<Partial<Record<ConversationTab, string>>>({});
  const [selectedMatchKey, setSelectedMatchKey] = useState<string | null>(null);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [foodContextRemoved, setFoodContextRemoved] = useState(false);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const researchRequests = useRef(new Map<string, Promise<ChatMessage | null>>());
  const initializedFoodPostId = useRef<string | null>(null);
  const currentFoodPostId = useRef<string | null>(foodPost?.id ?? null);
  currentFoodPostId.current = foodPost?.id ?? null;

  const selectedFoodMatch = foodPost?.foodDataMatches?.find(
    (match) => `${match.source}:${match.externalId}` === selectedMatchKey
  ) || foodPost?.foodDataMatches?.[0];

  const formatNutrient = (value: number | undefined, unit: string) =>
    value === undefined || !Number.isFinite(value) ? 'Não informado' : `${Number(value.toFixed(1))} ${unit}`;

  const buildFoodFactsContext = (post: FoodPost) => {
    const selectedMatch = post.foodDataMatches?.find(
      (record) => `${record.source}:${record.externalId}` === selectedMatchKey
    );
    const matches = selectedMatch
      ? [selectedMatch]
      : (post.foodDataMatches || []).slice(0, 3);

    if (!matches.length) {
      return [
        `Alimento: ${post.name}.`,
        `Descrição: ${post.description}.`,
        `Ingredientes conhecidos: ${post.ingredients.join(', ') || 'não informados'}.`,
        `Informações nutricionais da API: ${post.foodDataStatus === 'loaded' ? 'nenhuma correspondência encontrada' : 'ainda não consultadas'}.`,
        'Não estime valores nutricionais, peso, porção ou ingredientes ausentes.'
      ].join('\n');
    }

    return [
      'Registros nutricionais encontrados; cada registro pode representar variedade ou preparo diferente:',
      ...matches.map((match, index) => [
        `Registro ${index + 1}: ${match.name}.`,
        `Marca: ${match.brand}.`,
        `Fonte: ${match.source}.`,
        `Peso ou porção informado: ${match.quantity || 'não informado'}.`,
        `Valores por 100 g — energia: ${formatNutrient(match.caloriesPer100g, 'kcal')}; proteína: ${formatNutrient(match.proteinGPer100g, 'g')}; carboidratos: ${formatNutrient(match.carbohydratesGPer100g, 'g')}; gorduras: ${formatNutrient(match.fatGPer100g, 'g')}; sódio: ${formatNutrient(match.sodiumMgPer100g, 'mg')}.`,
        `Ingredientes no cadastro: ${match.ingredients.join(', ') || 'não informados'}.`,
        `Alérgenos declarados: ${match.allergens?.join(', ') || 'não informados'}.`
      ].join(' ')),
      'Não trate variedades diferentes como equivalentes. Não estime valores ausentes e diferencie os dados da API de hipóteses.'
    ].join('\n');
  };

  const runFoodResearch = (tab: ResearchTab, post: FoodPost): Promise<ChatMessage | null> => {
    const prompts: Record<ResearchTab, string> = {
      composition:
        'Na aba Composição, descreva objetivamente apenas os componentes conhecidos e o que a fonte confirma. Em até 3 frases; não repita a lista de ingredientes nem crie uma introdução genérica.',
      ingredients:
        'Na aba Ingredientes, responda primeiro se este alimento parece nutritivo e explique brevemente usando apenas os ingredientes e valores nutricionais informados. Considere que a avaliação depende da porção e do preparo; não classifique como saudável sem dados suficientes. Diferencie ingredientes conhecidos de valores nutricionais verificados. Se não for possível concluir, diga objetivamente quais dados faltam. Não invente valores nem repita a composição.',
      diseases:
        'Na aba Doenças, indique apenas alergias, intolerâncias ou condições com relação direta e bem estabelecida aos ingredientes fornecidos. Para cada risco, diga qual ingrediente o justifica e inclua a ressalva necessária sobre o rótulo. Não especule sobre contaminação cruzada, lactose, sulfitos ou outras condições sem evidência. Se não houver base suficiente, diga isso objetivamente em uma frase. Não repita a introdução nem a lista completa de ingredientes.'
    };
    const requestKey = `${post.id}:${tab}`;
    const pendingRequest = researchRequests.current.get(requestKey);
    if (pendingRequest) return pendingRequest;
    const existingResult = researchResults[tab];
    if (existingResult) return Promise.resolve(existingResult);

    setResearchLoading((current) => ({ ...current, [tab]: true }));
    setResearchErrors((current) => ({ ...current, [tab]: undefined }));
    const request = (async (): Promise<ChatMessage | null> => {
      try {
        const response = await onAskFoodChat(
          post,
          prompts[tab],
          buildFoodFactsContext(post),
          post.imageUrl
        );
        if (currentFoodPostId.current === post.id) {
          setResearchResults((current) => ({ ...current, [tab]: response }));
        }
        return response;
      } catch (error) {
        if (currentFoodPostId.current === post.id) {
          setResearchErrors((current) => ({
            ...current,
            [tab]: error instanceof Error ? error.message : 'A pesquisa da IA não foi concluída.'
          }));
          if (post.foodDataStatus !== 'loaded' && post.foodDataStatus !== 'loading') {
            void onLoadFoodData(post);
          }
        }
        return null;
      } finally {
        researchRequests.current.delete(requestKey);
        if (currentFoodPostId.current === post.id) {
          setResearchLoading((current) => ({ ...current, [tab]: false }));
        }
      }
    })();
    researchRequests.current.set(requestKey, request);
    return request;
  };

  const selectTab = (tab: FoodInfoTab) => {
    setActiveTab(tab);
    if (!foodPost || tab === 'chat') return;
    if (tab === 'data') {
      if (foodPost.foodDataStatus === 'error') void onLoadFoodData(foodPost, true);
      else if (foodPost.foodDataStatus !== 'loaded' && foodPost.foodDataStatus !== 'loading') {
        void onLoadFoodData(foodPost);
      }
      return;
    }
    void runFoodResearch(tab, foodPost);
  };

  const handleTabQuestionSubmit = async (
    event: React.FormEvent,
    tab: ConversationTab
  ) => {
    event.preventDefault();
    const post = foodPost;
    const question = tabDrafts[tab]?.trim();
    if (!post || !question || tabConversationLoading[tab]) return;

    const previousMessages = tabConversations[tab] || [];
    const initialResearchResult = tab === 'data' ? undefined : researchResults[tab];
    const history: ChatHistoryTurn[] = [
      ...(initialResearchResult
        ? [{ role: 'assistant' as const, content: initialResearchResult.text }]
        : []),
      ...previousMessages.map((message) => ({
        role: message.isFromUser ? 'user' as const : 'assistant' as const,
        content: message.text || (message.imageUrl ? '[Imagem de alimento enviada]' : '')
      }))
    ];
    const userMessage: ChatMessage = {
      id: `tab_user_${tab}_${Date.now()}`,
      isFromUser: true,
      text: question,
      timestampLabel: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    setTabDrafts((current) => ({ ...current, [tab]: '' }));
    setTabConversations((current) => ({
      ...current,
      [tab]: [...(current[tab] || []), userMessage]
    }));
    setTabConversationLoading((current) => ({ ...current, [tab]: true }));
    setTabConversationErrors((current) => ({ ...current, [tab]: undefined }));

    try {
      const response = await onAskFoodChat(
        post,
        `Seção: ${conversationTabTitles[tab]}. Responda objetivamente à pergunta: ${question}`,
        buildFoodFactsContext(post),
        post.imageUrl,
        history
      );
      if (currentFoodPostId.current === post.id) {
        setTabConversations((current) => ({
          ...current,
          [tab]: [...(current[tab] || []), response]
        }));
      }
    } catch (error) {
      if (currentFoodPostId.current === post.id) {
        setTabConversationErrors((current) => ({
          ...current,
          [tab]: error instanceof Error ? error.message : 'Não foi possível enviar a pergunta.'
        }));
      }
    } finally {
      if (currentFoodPostId.current === post.id) {
        setTabConversationLoading((current) => ({ ...current, [tab]: false }));
      }
    }
  };

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isThinking]);

  useEffect(() => {
    if (activeTab !== 'chat' && tabConversations[activeTab]?.length) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeTab, tabConversations, tabConversationLoading]);

  useEffect(() => {
    if (!foodPost) {
      initializedFoodPostId.current = null;
      setActiveTab('chat');
      setResearchResults({});
      setResearchLoading({});
      setResearchErrors({});
      setTabDrafts({});
      setTabConversations({});
      setTabConversationLoading({});
      setTabConversationErrors({});
      setSelectedMatchKey(null);
      setReportError(null);
      return;
    }
    if (initializedFoodPostId.current === foodPost.id) return;
    initializedFoodPostId.current = foodPost.id;
    setActiveTab(initialTab);
    setResearchResults({});
    setResearchLoading({});
    setResearchErrors({});
    setTabDrafts({});
    setTabConversations({});
    setTabConversationLoading({});
    setTabConversationErrors({});
    setSelectedMatchKey(null);
    setReportError(null);
    setFoodContextRemoved(false);
    if (!autoResearchOnOpen) return;
    const researchTab: ResearchTab =
      initialTab === 'ingredients' || initialTab === 'diseases' || initialTab === 'composition'
        ? initialTab
        : 'composition';
    void runFoodResearch(researchTab, foodPost);
  }, [foodPost?.id, autoResearchOnOpen, initialTab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPendingFile(f);
    setPendingPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() && !pendingFile) return;
    const sent = await onSendMessage(draft.trim(), pendingFile, foodPost);
    if (!sent) return;
    setDraft('');
    setPendingFile(null);
    setPendingPreview(null);
  };

  const renderResearchPanel = (tab: ResearchTab, title: string) => {
    if (!foodPost) return null;
    const result = researchResults[tab];
    const knownIngredients = selectedFoodMatch?.ingredients.length
      ? selectedFoodMatch.ingredients
      : foodPost.ingredients;

    return (
      <div className="space-y-3 p-3.5">
        <div>
          <h3 className="text-sm font-bold text-gray-900">{title}</h3>
          <p className="mt-0.5 text-xs text-gray-500">{foodPost.name}</p>
        </div>

        {tab === 'composition' && foodPost.nutritionTags.length > 0 && (
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-xs font-bold text-gray-800">Pontos identificados no alimento</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {foodPost.nutritionTags.map((tag) => (
                <span key={tag} className="rounded-full bg-green-50 px-2 py-1 text-[11px] font-medium text-green-800">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {tab === 'ingredients' && (
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-xs font-bold text-gray-800">Ingredientes disponíveis</p>
            <p className="mt-1 text-[11px] text-gray-500">
              {selectedFoodMatch?.ingredients.length
                ? `Conforme ${selectedFoodMatch.source}.`
                : 'Informação do post; ainda sem confirmação pela API.'}
            </p>
            {knownIngredients.length ? (
              <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-gray-700">
                {knownIngredients.map((ingredient, index) => <li key={`${ingredient}-${index}`}>{ingredient}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-gray-500">A lista de ingredientes não foi informada.</p>
            )}
          </div>
        )}

        {tab === 'diseases' && (
          <p className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs text-amber-900">
            Relações gerais para informação; não é diagnóstico nem substitui orientação profissional.
          </p>
        )}

        {researchLoading[tab] && (
          <p className="rounded-xl bg-green-50 p-3 text-xs text-green-800">
            Consultando a Nutrita...
          </p>
        )}

        {researchErrors[tab] && (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-semibold">A IA não respondeu; buscando dados da API como alternativa.</p>
            <p className="mt-1 break-words">{researchErrors[tab]}</p>
            {foodPost.foodDataStatus === 'loaded' && !foodPost.foodDataMatches?.length && (
              <p className="mt-1">A API também não encontrou um cadastro correspondente.</p>
            )}
            <button
              type="button"
              onClick={() => void runFoodResearch(tab, foodPost)}
              className="mt-2 font-bold underline"
            >
              Tentar a IA novamente
            </button>
          </div>
        )}

        {researchErrors[tab] && selectedFoodMatch && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-3">
            <p className="text-xs font-bold text-green-900">
              Alternativa da API · {selectedFoodMatch.source}
            </p>
            <p className="mt-1 text-xs text-gray-800">{selectedFoodMatch.name}</p>
            <p className="mt-1 text-[11px] text-gray-600">
              {formatNutrient(selectedFoodMatch.caloriesPer100g, 'kcal')} ·{' '}
              {formatNutrient(selectedFoodMatch.carbohydratesGPer100g, 'g')} de carboidratos ·{' '}
              {formatNutrient(selectedFoodMatch.proteinGPer100g, 'g')} de proteína por 100 g
            </p>
            <button
              type="button"
              onClick={() => selectTab('data')}
              className="mt-2 text-xs font-bold text-green-800 underline"
            >
              Ver todos os dados da API
            </button>
          </div>
        )}

        {result && (
          <article className="rounded-xl border border-gray-200 bg-white p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-green-800">
              <Sparkles className="h-4 w-4" />
              Resultado da Nutrita
            </div>
            <p className="whitespace-pre-wrap text-xs leading-relaxed text-gray-800">{result.text}</p>
            {tab === 'diseases' && result.possibleCauses?.length ? (
              <div className="mt-3 border-t border-gray-100 pt-2">
                <p className="text-xs font-bold text-gray-800">Pontos de atenção</p>
                <ul className="mt-1 list-inside list-disc space-y-1 text-xs text-gray-700">
                  {result.possibleCauses.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
                </ul>
              </div>
            ) : null}
            {result.recommendations?.length ? (
              <div className="mt-3 border-t border-gray-100 pt-2">
                <p className="text-xs font-bold text-gray-800">
                  {tab === 'ingredients' ? 'Sugestão de preparo (IA)' : 'Recomendações'}
                </p>
                <ul className="mt-1 list-inside list-disc space-y-1 text-xs text-gray-700">
                  {result.recommendations.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}
                </ul>
              </div>
            ) : null}
          </article>
        )}
        {renderTabConversation(tab)}
      </div>
    );
  };

  const renderTabConversation = (tab: ConversationTab) => (
    <div className="space-y-2" aria-live="polite">
      {(tabConversations[tab] || []).map((message) => (
        <div key={message.id} className={`flex ${message.isFromUser ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`max-w-[90%] whitespace-pre-wrap rounded-xl px-3 py-2 text-xs leading-relaxed ${
              message.isFromUser
                ? 'bg-green-700 text-white'
                : 'border border-gray-200 bg-white text-gray-800'
            }`}
          >
            {message.text}
          </div>
        </div>
      ))}
      {tabConversationLoading[tab] && (
        <p className="text-xs text-green-800" role="status">A IA está respondendo...</p>
      )}
      {tabConversationErrors[tab] && (
        <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700" role="alert">
          {tabConversationErrors[tab]}
        </p>
      )}
      <div ref={listEndRef} />
    </div>
  );

  const renderApiData = () => {
    if (!foodPost) return null;
    const matches = foodPost.foodDataMatches || [];
    const nutrientRows: { label: string; value: number | undefined; unit: string }[] = selectedFoodMatch
      ? [
          { label: 'Calorias', value: selectedFoodMatch.caloriesPer100g, unit: 'kcal' },
          { label: 'Proteína', value: selectedFoodMatch.proteinGPer100g, unit: 'g' },
          { label: 'Carboidratos', value: selectedFoodMatch.carbohydratesGPer100g, unit: 'g' },
          { label: 'Gorduras', value: selectedFoodMatch.fatGPer100g, unit: 'g' },
          { label: 'Gordura saturada', value: selectedFoodMatch.saturatedFatGPer100g, unit: 'g' },
          { label: 'Açúcares', value: selectedFoodMatch.sugarsGPer100g, unit: 'g' },
          { label: 'Fibras', value: selectedFoodMatch.fiberGPer100g, unit: 'g' },
          { label: 'Sódio', value: selectedFoodMatch.sodiumMgPer100g, unit: 'mg' }
        ]
      : [];

    return (
      <div className="space-y-3 overflow-y-auto p-3.5">
        <div>
          <h3 className="text-sm font-bold text-gray-900">Dados nutricionais da API</h3>
          <p className="mt-0.5 text-xs text-gray-500">{foodPost.name}</p>
        </div>

        {foodPost.foodDataStatus === 'loading' && (
          <p className="rounded-xl bg-green-50 p-3 text-xs text-green-800">Consultando Open Food Facts e USDA...</p>
        )}

        {foodPost.foodDataStatus === 'error' && (
          <div role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
            <p>{foodPost.foodDataError || 'Não foi possível consultar as bases de alimentos.'}</p>
            <button
              type="button"
              onClick={() => onLoadFoodData(foodPost, true)}
              className="mt-2 font-bold underline"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {foodPost.foodDataStatus === 'loaded' && matches.length === 0 && (
          <p className="rounded-xl border border-gray-200 bg-white p-3 text-xs text-gray-600">
            Nenhum produto correspondente foi encontrado. Não estimamos peso ou valores nutricionais.
          </p>
        )}

        {matches.length > 1 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-gray-600">Selecione o cadastro correspondente</p>
            {matches.map((match: ExternalFoodRecord) => {
              const key = `${match.source}:${match.externalId}`;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={isDownloadingReport}
                  onClick={() => {
                    setSelectedMatchKey(key);
                    setResearchResults({});
                    setResearchErrors({});
                    setTabConversations({});
                    setTabConversationErrors({});
                  }}
                  className={`w-full rounded-xl border p-2 text-left ${
                    selectedFoodMatch?.externalId === match.externalId && selectedFoodMatch.source === match.source
                      ? 'border-green-600 bg-green-50'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <span className="block truncate text-xs font-bold text-gray-800">{match.name}</span>
                  <span className="text-[11px] text-gray-500">{match.source} · {match.brand}</span>
                </button>
              );
            })}
          </div>
        )}

        {selectedFoodMatch && (
          <article className="rounded-xl border border-gray-200 bg-white p-3.5">
            <div className="flex items-start gap-2">
              {selectedFoodMatch.imageUrl && (
                <img
                  src={selectedFoodMatch.imageUrl}
                  alt=""
                  className="h-14 w-14 rounded-lg object-cover"
                />
              )}
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-gray-900">{selectedFoodMatch.name}</h4>
                <p className="mt-0.5 text-xs text-gray-500">
                  {selectedFoodMatch.brand} · {selectedFoodMatch.source}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  Peso/porção: {selectedFoodMatch.quantity || 'não informado'}
                  {selectedFoodMatch.nutriScore ? ` · Nutri-Score ${selectedFoodMatch.nutriScore}` : ''}
                </p>
              </div>
            </div>

            <p className="mb-1.5 mt-3 text-xs font-bold text-gray-700">Valores por 100 g</p>
            <div className="grid grid-cols-2 gap-2">
              {nutrientRows.map(({ label, value, unit }) => (
                <div key={label} className="rounded-lg bg-gray-50 px-2.5 py-2">
                  <p className="text-[11px] text-gray-500">{label}</p>
                  <p className="text-xs font-bold text-gray-900">
                    {formatNutrient(value, unit)}
                  </p>
                </div>
              ))}
            </div>

            {selectedFoodMatch.ingredients.length > 0 && (
              <p className="mt-3 text-xs leading-relaxed text-gray-700">
                <strong>Ingredientes:</strong> {selectedFoodMatch.ingredients.join(', ')}
              </p>
            )}
            {selectedFoodMatch.allergens?.length ? (
              <p className="mt-2 text-xs leading-relaxed text-amber-800">
                <strong>Alérgenos declarados:</strong> {selectedFoodMatch.allergens.join(', ')}
              </p>
            ) : null}
            <p className="mt-3 border-t border-gray-100 pt-2 text-[10px] text-gray-500">
              Dados conforme o cadastro da fonte. Valores ausentes não foram estimados; a porção do produto pode diferir de 100 g.
            </p>
          </article>
        )}
        {renderTabConversation('data')}
      </div>
    );
  };

  const handleDownloadReport = async () => {
    if (!foodPost || isDownloadingReport) return;
    setIsDownloadingReport(true);
    setReportError(null);
    try {
      const researchTabs: ResearchTab[] = ['composition', 'ingredients', 'diseases'];
      const research = await Promise.all(
        researchTabs.map((tab) => runFoodResearch(tab, foodPost))
      );
      let apiMatches = foodPost.foodDataMatches || [];
      let apiError = foodPost.foodDataError;
      if (foodPost.foodDataStatus !== 'loaded') {
        const fetchedMatches = await onLoadFoodData(
          foodPost,
          foodPost.foodDataStatus === 'error'
        );
        if (fetchedMatches) {
          apiMatches = fetchedMatches;
          apiError = undefined;
        } else {
          apiError = foodPost.foodDataError || 'A consulta à API não foi concluída.';
        }
      }

      const reportMatch = apiMatches.find(
        (match) => `${match.source}:${match.externalId}` === selectedMatchKey
      ) || apiMatches[0];
      const reportNutrient = (value: number | undefined, unit: string) =>
        value === undefined ? 'Não informado' : `${value} ${unit}`;
      const reportResearch = (title: string, result: ChatMessage | null) => {
        if (!result) return `${title}\nIA indisponível: nenhum resultado confirmado para esta seção.`;
        return [
          title,
          result.text,
          ...(result.possibleCauses?.length ? [`Pontos de atenção: ${result.possibleCauses.join('; ')}`] : []),
          ...(result.recommendations?.length ? [`Recomendações: ${result.recommendations.join('; ')}`] : [])
        ].join('\n');
      };
      const apiSection = reportMatch
        ? [
            'DADOS NUTRICIONAIS DA API',
            `Produto: ${reportMatch.name}`,
            `Marca: ${reportMatch.brand}`,
            `Fonte: ${reportMatch.source}`,
            `Peso/porção informado: ${reportMatch.quantity || 'não informado'}`,
            `Energia por 100 g: ${reportNutrient(reportMatch.caloriesPer100g, 'kcal')}`,
            `Proteína por 100 g: ${reportNutrient(reportMatch.proteinGPer100g, 'g')}`,
            `Carboidratos por 100 g: ${reportNutrient(reportMatch.carbohydratesGPer100g, 'g')}`,
            `Gorduras por 100 g: ${reportNutrient(reportMatch.fatGPer100g, 'g')}`,
            `Gordura saturada por 100 g: ${reportNutrient(reportMatch.saturatedFatGPer100g, 'g')}`,
            `Açúcares por 100 g: ${reportNutrient(reportMatch.sugarsGPer100g, 'g')}`,
            `Fibras por 100 g: ${reportNutrient(reportMatch.fiberGPer100g, 'g')}`,
            `Sódio por 100 g: ${reportNutrient(reportMatch.sodiumMgPer100g, 'mg')}`,
            `Ingredientes do cadastro: ${reportMatch.ingredients.join(', ') || 'não informados'}`,
            `Alérgenos declarados: ${reportMatch.allergens?.join(', ') || 'não informados'}`,
            `Nutri-Score: ${reportMatch.nutriScore || 'não informado'}`
          ].join('\n')
        : [
            'DADOS NUTRICIONAIS DA API',
            apiError
              ? `Não foi possível consultar a API: ${apiError}`
              : 'Nenhum cadastro correspondente foi encontrado. Valores não foram estimados.'
          ].join('\n');
      const knownIngredients = reportMatch?.ingredients.length
        ? `Ingredientes conforme ${reportMatch.source}: ${reportMatch.ingredients.join(', ')}`
        : `Ingredientes informados no post, sem confirmação da API: ${foodPost.ingredients.join(', ') || 'não informados'}`;
      const chatHistory = messages
        .map((message) => `${message.isFromUser ? 'Usuário' : 'Assistente'} (${message.timestampLabel}): ${message.text}`)
        .join('\n\n');
      const report = [
        `RELATÓRIO INFORMATIVO DO ALIMENTO`,
        `Alimento em foco: ${foodPost.name}`,
        `Gerado em: ${new Date().toLocaleString('pt-BR')}`,
        `Imagem anexada como contexto: ${foodPost.imageUrl ? 'sim' : 'não'}`,
        '',
        reportResearch('COMPOSIÇÃO', research[0]),
        '',
        reportResearch('INGREDIENTES E RECEITA', research[1]),
        knownIngredients,
        '',
        reportResearch('DOENÇAS E PONTOS DE ATENÇÃO', research[2]),
        '',
        apiSection,
        '',
        'CONVERSA COM A IA',
        chatHistory || 'Nenhuma mensagem na conversa.',
        '',
        'OBSERVAÇÃO: Conteúdo informativo, não diagnóstico. Ingredientes e valores da API dependem do cadastro selecionado; valores ausentes não foram estimados. Consulte profissionais de saúde para orientação individual.'
      ].join('\n');

      const file = new Blob([report], { type: 'text/plain;charset=utf-8' });
      const downloadUrl = URL.createObjectURL(file);
      const link = document.createElement('a');
      const fileSlug = foodPost.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'alimento';
      link.href = downloadUrl;
      link.download = `relatorio-${fileSlug}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      setReportError(error instanceof Error ? error.message : 'Não foi possível gerar o relatório.');
    } finally {
      setIsDownloadingReport(false);
    }
  };

  const handleAnalyzePinnedImage = () => {
    if (!foodPost) return;
    setActiveTab('chat');
    onSendMessage(
      `Descreva objetivamente o que aparece na imagem de ${foodPost.name} (aparência, camadas, preparo e ingredientes visíveis). Separe observações visuais de ingredientes que não podem ser confirmados e explique os pontos de atenção sem inventar calorias, peso ou composição.`,
      foodPost.imageUrl,
      foodPost
    );
  };

  const handledAutoDownloadRequest = useRef(0);
  useEffect(() => {
    if (!foodPost || autoDownloadReportRequestId <= 0) return;
    if (handledAutoDownloadRequest.current === autoDownloadReportRequestId) return;
    handledAutoDownloadRequest.current = autoDownloadReportRequestId;
    void handleDownloadReport();
  }, [autoDownloadReportRequestId, foodPost?.id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="flex h-full w-full max-w-[440px] flex-col bg-[#F9FAFB] shadow-2xl sm:h-[92vh] sm:overflow-hidden sm:rounded-3xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100"
            aria-label="Voltar"
          >
            <ArrowLeft className="h-5 w-5 text-gray-900" />
          </button>
          <h2 className="font-display text-lg font-bold text-gray-900">Chat com IA</h2>
          <div className="w-10" />
        </header>
        <p className="shrink-0 border-b border-green-100 bg-green-50 px-4 py-1.5 text-center text-[10px] font-medium text-green-900">
          Cada análise ou mensagem com IA usa {AI_ACTION_CREDIT_COST} créditos; um relatório pode usar mais de uma análise.
        </p>

        {foodPost && (
          <>
            <section className="flex shrink-0 items-center gap-2.5 border-b border-gray-200 bg-white px-3 py-2">
              <img
                src={foodPost.imageUrl}
                alt={`Imagem anexada: ${foodPost.name}`}
                className="h-12 w-12 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-green-700">
                  Imagem anexada · alimento em foco
                </p>
                <p className="truncate text-xs font-bold text-gray-900">{foodPost.name}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFoodContextRemoved(true);
                  onRemoveFoodContext();
                }}
                aria-label="Remover imagem e contexto do alimento"
                title="Remover imagem e contexto"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-red-600"
              >
                <X className="h-4 w-4" />
              </button>
            </section>
            <div className="shrink-0 border-b border-gray-200 bg-white px-3 py-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAnalyzePinnedImage}
                  disabled={isThinking}
                  aria-label="Analisar imagem do alimento com IA"
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-2 py-2 text-[11px] font-bold text-green-900 hover:bg-green-100 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Analisar imagem</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadReport()}
                  disabled={
                    isDownloadingReport ||
                    foodPost.foodDataStatus === 'loading' ||
                    Object.values(researchLoading).some(Boolean)
                  }
                  aria-label="Baixar relatório completo"
                  title="Baixar relatório completo em arquivo TXT"
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-green-700 px-2 py-2 text-[11px] font-bold text-white hover:bg-green-800 disabled:cursor-wait disabled:opacity-60"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>{isDownloadingReport ? 'Preparando...' : 'Relatório'}</span>
                </button>
              </div>
              {reportError && <p role="alert" className="mt-1 text-[10px] text-red-600">{reportError}</p>}
            </div>
            <nav
              role="tablist"
              aria-label="Informações do alimento e conversa"
              className="grid shrink-0 grid-cols-5 border-b border-gray-200 bg-white"
            >
              {([
                ['composition', 'Composição', Sparkles],
                ['ingredients', 'Ingredientes', Leaf],
                ['diseases', 'Doenças', HeartPulse],
                ['chat', 'Chat', MessageCircle],
                ['data', 'Dados', Database]
              ] as const).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  aria-label={tab === 'diseases' ? 'Doenças relacionadas' : label}
                  title={tab === 'diseases' ? 'Doenças relacionadas' : label}
                  onClick={() => selectTab(tab)}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1 border-r border-gray-100 px-0.5 py-2 text-[9px] font-semibold ${
                    activeTab === tab ? 'text-green-800' : 'text-gray-500'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </nav>
          </>
        )}

        {activeTab === 'chat' ? (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3.5 py-3">
          <div className="flex justify-center">
            <span className="rounded-full bg-gray-200/75 px-3.5 py-1 text-xs font-medium text-gray-600">
              Hoje
            </span>
          </div>
          {foodContextRemoved && (
            <p className="rounded-xl border border-gray-200 bg-white p-2.5 text-xs text-gray-600">
              Imagem removida. As próximas perguntas não usarão esse alimento como contexto.
            </p>
          )}

          {messages.map((m) =>
            m.isFromUser ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-2xl rounded-br-md bg-[#1F8A4C] px-3.5 py-2.5 text-white shadow-sm">
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Foto enviada"
                      className="mb-2 h-32 w-full rounded-xl object-cover"
                    />
                  )}
                  <p className="text-sm leading-snug">{m.text}</p>
                  <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-white/85">
                    <span>{m.timestampLabel}</span>
                    <CheckCheck className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>
            ) : (
              <div key={m.id} className="relative pt-2.5 pr-2">
                <div className="ml-2.5 rounded-2xl border border-gray-200 bg-white p-4 pl-5 shadow-xs">
                  <div className="flex items-center gap-1.5 pl-6">
                    <h3 className="font-display text-base font-bold text-gray-900">Resposta da IA</h3>
                    <ShieldCheck className="h-4 w-4 text-[#1F8A4C]" />
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-gray-800">{m.text}</p>

                  {m.possibleCauses && m.possibleCauses.length > 0 && (
                    <div className="mt-3.5">
                      <p className="text-sm font-bold text-gray-900">Possíveis causas</p>
                      <ul className="mt-1.5 space-y-1.5 text-[13px] text-gray-800">
                        {m.possibleCauses.map((c, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-bold">•</span>
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {typeof m.accuracyPercent === 'number' && (
                    <div className="mt-3.5 border-t border-gray-100 pt-3">
                      <p className="text-sm font-bold text-gray-900">
                        Nível de precisão da análise:{' '}
                        <span className="text-[#1F8A4C]">{m.accuracyPercent}%</span>
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        Essa é uma estimativa baseada em dados científicos e no perfil do alimento.
                      </p>
                    </div>
                  )}

                  {m.recommendations && m.recommendations.length > 0 && (
                    <div className="mt-3.5 border-t border-gray-100 pt-3">
                      <p className="text-sm font-bold text-gray-900">Recomendações</p>
                      <ul className="mt-1.5 space-y-1.5 text-[13px] text-gray-800">
                        {m.recommendations.map((r, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#1F8A4C] text-white">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="mt-2 text-right text-[11px] text-gray-400">{m.timestampLabel}</p>
                  <div className="mt-2 flex items-center gap-1.5 border-t border-gray-100 pt-2 text-[11px] text-gray-500">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>Essa resposta não substitui orientação médica ou nutricional profissional.</span>
                  </div>
                </div>

                {/* Top-left green sparkle badge */}
                <span className="absolute top-0 left-0 flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-[#1F8A4C] text-white shadow">
                  <Sparkles className="h-5 w-5" />
                </span>
              </div>
            )
          )}
          <div ref={listEndRef} />
          </div>
        ) : activeTab === 'data' ? (
          <div className="min-h-0 flex-1 overflow-y-auto">{renderApiData()}</div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            {renderResearchPanel(activeTab, activeTab === 'composition'
              ? 'Composição do produto'
              : activeTab === 'ingredients'
                ? 'Ingredientes e receita'
                : 'Doenças relacionadas')}
          </div>
        )}

        {/* Thinking + Input + Bottom Nav */}
        <div className="bg-[#F9FAFB] pt-1">
          {activeTab === 'chat' && (
            <>
              {isThinking && (
                <div className="flex items-center justify-end gap-1.5 px-5 pb-1 text-xs font-medium text-gray-600">
                  <Sparkles className="h-3.5 w-3.5 text-[#1F8A4C]" />
                  <span>IA está pensando...</span>
                </div>
              )}

              {pendingPreview && (
                <div className="mx-3.5 mb-1.5 flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-1.5">
                  <img src={pendingPreview} alt="Prévia" className="h-10 w-10 rounded-lg object-cover" />
                  <span className="flex-1 text-xs font-medium text-gray-700">Foto pronta para envio</span>
                  <button
                    onClick={() => {
                      setPendingFile(null);
                      setPendingPreview(null);
                    }}
                    className="rounded-full p-1 hover:bg-gray-100"
                  >
                    <X className="h-4 w-4 text-gray-600" />
                  </button>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="mx-3.5 mb-2 flex items-center gap-2 rounded-full border border-gray-200 bg-white px-2.5 py-1.5 shadow-sm"
              >
                <label
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F8A4C] hover:bg-green-50"
                  title="Enviar foto do alimento"
                >
                  <Plus className="h-6 w-6" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                </label>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Digite sua pergunta..."
                  className="flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
                />
                <button
                  type="submit"
                  disabled={isThinking || (!draft.trim() && !pendingFile)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1F8A4C] text-white hover:bg-green-800 disabled:opacity-50"
                  aria-label="Enviar"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
          {activeTab !== 'chat' && foodPost && (
            <>
              <form
                onSubmit={(event) => void handleTabQuestionSubmit(event, activeTab)}
                className="mx-3.5 mb-2 flex items-end gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-sm"
              >
                <textarea
                  rows={2}
                  value={tabDrafts[activeTab] || ''}
                  onChange={(event) =>
                    setTabDrafts((current) => ({ ...current, [activeTab]: event.target.value }))
                  }
                  placeholder={conversationTabPlaceholders[activeTab]}
                  aria-label={`Pergunte sobre ${conversationTabTitles[activeTab]}`}
                  className="max-h-20 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                />
                <button
                  type="submit"
                  disabled={Boolean(tabConversationLoading[activeTab]) || !tabDrafts[activeTab]?.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1F8A4C] text-white hover:bg-green-800 disabled:opacity-50"
                  aria-label="Enviar pergunta"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}

          <nav className="grid grid-cols-5 border-t border-gray-200 bg-white py-2">
            <button
              onClick={() => {
                onClose();
                onNavigateTab('feed');
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
            >
              <Home className="h-5 w-5" />
              <span>Início</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onNavigateTab('explore');
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
            >
              <Search className="h-5 w-5" />
              <span>Explorar</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onNavigateTab('meals');
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
            >
              <Utensils className="h-5 w-5" />
              <span>Refeições</span>
            </button>
            <button className="flex flex-col items-center gap-0.5 text-[11px] font-bold text-[#1F8A4C]">
              <MessageCircle className="h-5 w-5 fill-[#1F8A4C] text-[#1F8A4C]" />
              <span>Chat com IA</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onNavigateTab('profile');
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
            >
              <User className="h-5 w-5" />
              <span>Perfil</span>
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
};
