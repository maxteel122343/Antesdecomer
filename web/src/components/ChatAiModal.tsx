import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Database,
  Download,
  Dumbbell,
  BookOpen,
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
import { searchFoodDatabasesWeb } from '../lib/foodDatabases';
import { searchScientificStudies } from '../lib/scientificResearch';
import type { ScientificStudy } from '../lib/scientificResearch';

type FoodInfoTab = 'composition' | 'ingredients' | 'diseases' | 'scientific' | 'coach' | 'chat' | 'data';
type ResearchTab = Extract<FoodInfoTab, 'composition' | 'ingredients' | 'diseases'>;
type ConversationTab = Exclude<FoodInfoTab, 'chat'>;
type ApiSourceFilter = 'all' | ExternalFoodRecord['source'];
type ChatHistoryTurn = { role: 'user' | 'assistant'; content: string };
const conversationTabTitles: Record<ConversationTab, string> = {
  composition: 'Composição',
  ingredients: 'Ingredientes',
  diseases: 'Doenças relacionadas',
  scientific: 'Pesquisa científica',
  coach: 'Coach Fitness',
  data: 'Dados da API'
};
const conversationTabPlaceholders: Record<ConversationTab, string> = {
  composition: 'Pergunte sobre a composição...',
  ingredients: 'Pergunte sobre nutrição, ingredientes ou preparo...',
  diseases: 'Pergunte sobre alergias e condições...',
  scientific: 'Pergunte sobre estes estudos...',
  coach: 'Pergunte sobre seus registros e treino...',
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
  initialPrompt?: string | null;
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
  initialPrompt = null,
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
  const [apiSearchQuery, setApiSearchQuery] = useState('');
  const [apiSearchResults, setApiSearchResults] = useState<ExternalFoodRecord[]>([]);
  const [apiSourceFilter, setApiSourceFilter] = useState<ApiSourceFilter>('all');
  const [apiSearchLoading, setApiSearchLoading] = useState(false);
  const [apiSearchError, setApiSearchError] = useState<string | null>(null);
  const [hasSearchedApi, setHasSearchedApi] = useState(false);
  const [chatContextOverride, setChatContextOverride] = useState<FoodPost | null>(null);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [foodContextRemoved, setFoodContextRemoved] = useState(false);
  const [scientificQuery, setScientificQuery] = useState(foodPost?.name || '');
  const [scientificArticles, setScientificArticles] = useState<ScientificStudy[]>([]);
  const [scientificLoading, setScientificLoading] = useState(false);
  const [scientificError, setScientificError] = useState<string | null>(null);
  const [scientificSummary, setScientificSummary] = useState<ChatMessage | null>(null);
  const [scientificSummaryLoading, setScientificSummaryLoading] = useState(false);
  const [scientificSummaryError, setScientificSummaryError] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const researchRequests = useRef(new Map<string, Promise<ChatMessage | null>>());
  const initializedFoodPostId = useRef<string | null>(null);
  const initialPromptSentRef = useRef<string | null>(null);
  const currentFoodPostId = useRef<string | null>(foodPost?.id ?? null);
  const currentFoodPost = chatContextOverride || foodPost;
  currentFoodPostId.current = currentFoodPost?.id ?? null;

  const availableFoodMatches = [...(foodPost?.foodDataMatches || []), ...apiSearchResults].filter(
    (match, index, matches) =>
      matches.findIndex(
        (candidate) =>
          candidate.source === match.source && candidate.externalId === match.externalId
      ) === index
  );
  const selectedFoodMatch = availableFoodMatches.find(
    (match) => `${match.source}:${match.externalId}` === selectedMatchKey
  ) || (hasSearchedApi ? apiSearchResults[0] : foodPost?.foodDataMatches?.[0]);

  const formatNutrient = (value: number | undefined, unit: string) =>
    value === undefined || !Number.isFinite(value) ? 'Não informado' : `${Number(value.toFixed(1))} ${unit}`;

  const buildApiFallbackSummary = (tab: ConversationTab, record: ExternalFoodRecord) => {
    const ingredients = record.ingredients.length
      ? record.ingredients.join(', ')
      : 'não informados no cadastro';
    const nutrition = [
      `energia ${formatNutrient(record.caloriesPer100g, 'kcal')}`,
      `proteína ${formatNutrient(record.proteinGPer100g, 'g')}`,
      `carboidratos ${formatNutrient(record.carbohydratesGPer100g, 'g')}`,
      `gorduras ${formatNutrient(record.fatGPer100g, 'g')}`,
      `sódio ${formatNutrient(record.sodiumMgPer100g, 'mg')}`
    ].join('; ');

    if (tab === 'diseases') {
      const allergens = record.allergens?.length
        ? record.allergens.join(', ')
        : 'nenhum alérgeno declarado neste cadastro';
      return `A fonte declara: ${allergens}. O cadastro não permite concluir que o alimento cause ou trate uma doença; confirme os ingredientes no rótulo e considere sua condição individual.`;
    }

    if (tab === 'ingredients') {
      return `Ingredientes registrados: ${ingredients}. Por 100 g, a fonte informa ${nutrition}. Esses dados não bastam para concluir se uma refeição é nutritiva sem considerar porção e preparo.`;
    }

    if (tab === 'data') {
      return `Cadastro de ${record.name}, marca ${record.brand}, fonte ${record.source}. Por 100 g: ${nutrition}. Ingredientes: ${ingredients}.`;
    }

    return `O cadastro de ${record.name} (${record.source}) informa estes ingredientes: ${ingredients}. Por 100 g: ${nutrition}.`;
  };

  const buildFoodFactsContext = (post: FoodPost) => {
    const selectedMatch = availableFoodMatches.find(
      (record) => `${record.source}:${record.externalId}` === selectedMatchKey
    );
    const matches = selectedMatch
      ? [selectedMatch]
      : [...(post.foodDataMatches || []), ...apiSearchResults].slice(0, 3);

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

  const searchApiRecords = async (query: string, source: ApiSourceFilter) => {
    setApiSearchLoading(true);
    setApiSearchError(null);
    setHasSearchedApi(true);
    try {
      const results = await searchFoodDatabasesWeb(query, source);
      setApiSearchResults(results);
      setSelectedMatchKey(results[0] ? `${results[0].source}:${results[0].externalId}` : null);
      if (!results.length) setApiSearchError('Nenhum alimento correspondente foi encontrado nas APIs.');
    } catch (error) {
      setApiSearchResults([]);
      setApiSearchError(
        error instanceof Error ? error.message : 'Não foi possível consultar as APIs de alimentos.'
      );
    } finally {
      setApiSearchLoading(false);
    }
  };

  const handleApiSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    const query = apiSearchQuery.trim();
    if (!query || apiSearchLoading) return;
    await searchApiRecords(query, apiSourceFilter);
  };

  const buildScientificStudiesContext = (articles: ScientificStudy[]) => [
    'Estudos retornados pela busca do Europe PMC. Cite os estudos pelo número entre colchetes e diferencie associação de causalidade; não extrapole além dos resumos disponíveis.',
    ...articles.slice(0, 6).map((article, index) => [
      `[${index + 1}] ${article.title}`,
      `Autores: ${article.authors}. Periódico: ${article.journal}. Ano: ${article.year}.`,
      `Resumo: ${article.abstract.slice(0, 900)}`
    ].join(' ')),
    'Se os estudos não responderem à pergunta ou tiverem limitações, deixe isso explícito. Não invente resultados nem referências.'
  ].join('\n');

  const handleScientificSearch = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const post = currentFoodPost;
    const query = scientificQuery.trim() || post?.name || '';
    if (!post || !query || scientificLoading) return;

    setScientificQuery(query);
    setScientificLoading(true);
    setScientificError(null);
    setScientificArticles([]);
    setScientificSummary(null);
    setScientificSummaryError(null);
    try {
      const articles = await searchScientificStudies(query);
      if (currentFoodPostId.current !== post.id) return;
      setScientificArticles(articles);
      if (!articles.length) setScientificError('Nenhum estudo correspondente foi encontrado no Europe PMC.');
    } catch (error) {
      if (currentFoodPostId.current === post.id) {
        setScientificError(
          error instanceof Error ? error.message : 'Não foi possível consultar os estudos científicos.'
        );
      }
    } finally {
      if (currentFoodPostId.current === post.id) setScientificLoading(false);
    }
  };

  const handleScientificSummary = async () => {
    const post = currentFoodPost;
    if (!post || !scientificArticles.length || scientificSummaryLoading) return;

    setScientificSummaryLoading(true);
    setScientificSummaryError(null);
    try {
      const response = await onAskFoodChat(
        post,
        'Sintetize os estudos científicos listados, cite cada afirmação com o número do artigo entre colchetes, explique brevemente as limitações e não apresente isso como orientação médica individual.',
        [
          buildFoodFactsContext(post),
          buildScientificStudiesContext(scientificArticles)
        ].join('\n\n')
      );
      if (currentFoodPostId.current === post.id) setScientificSummary(response);
    } catch (error) {
      if (currentFoodPostId.current === post.id) {
        setScientificSummaryError(
          error instanceof Error ? error.message : 'Não foi possível sintetizar os estudos com IA.'
        );
      }
    } finally {
      if (currentFoodPostId.current === post.id) setScientificSummaryLoading(false);
    }
  };

  const useApiRecordInChat = (record: ExternalFoodRecord) => {
    if (!currentFoodPost) return;
    const matchKey = `${record.source}:${record.externalId}`;
    const chatPost: FoodPost = {
      ...currentFoodPost,
      id: `api_${record.source.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${record.externalId}`,
      name: record.name,
      description: `Cadastro nutricional consultado em ${record.source}.`,
      authorName: record.source,
      authorHandle: '@base-de-alimentos',
      imageUrl: record.imageUrl || '',
      nutritionTags: record.nutritionTags,
      ingredients: record.ingredients,
      caloriesKcal: record.caloriesPer100g,
      sodiumMg: record.sodiumMgPer100g,
      likesCount: 0,
      isLiked: false,
      totalCommentsCount: 0,
      similarPhotos: [
        {
          id: `api_record_${matchKey}`,
          label: `${record.name} · ${record.source}`,
          imageUrl: record.imageUrl || '',
          isSelected: true,
          foodDataMatchKey: matchKey
        }
      ],
      comments: [],
      foodDataMatches: [record],
      foodDataStatus: 'loaded'
    };

    setChatContextOverride(chatPost);
    setFoodContextRemoved(false);
    setSelectedMatchKey(matchKey);
    setActiveTab('chat');
    void onSendMessage(
      `Analise o cadastro de ${record.name} da fonte ${record.source}. Explique os valores nutricionais e ingredientes disponíveis, informe as limitações do cadastro e não estime dados ausentes.`,
      null,
      chatPost
    );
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
          null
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
    if (!currentFoodPost || tab === 'chat') return;
    if (tab === 'scientific') {
      if (!scientificArticles.length && !scientificLoading) void handleScientificSearch();
      return;
    }
    if (tab === 'coach') return;
    if (tab === 'data') {
      if (currentFoodPost.foodDataStatus === 'error') void onLoadFoodData(currentFoodPost, true);
      else if (currentFoodPost.foodDataStatus !== 'loaded' && currentFoodPost.foodDataStatus !== 'loading') {
        void onLoadFoodData(currentFoodPost);
      }
      return;
    }
    void runFoodResearch(tab, currentFoodPost);
  };

  const handleTabQuestionSubmit = async (
    event: React.FormEvent,
    tab: ConversationTab
  ) => {
    event.preventDefault();
    const post = currentFoodPost;
    const question = tabDrafts[tab]?.trim();
    if (!post || !question || tabConversationLoading[tab]) return;

    const previousMessages = tabConversations[tab] || [];
    const initialResearchResult =
      tab === 'scientific'
        ? scientificSummary
        : tab === 'coach' || tab === 'data'
          ? undefined
          : researchResults[tab];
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
      const sectionPrompt =
        tab === 'coach'
          ? `Coach Fitness: use os registros do calendário como publicações, não como consumo confirmado. Não presuma porções, metas ou necessidades pessoais que não foram informadas. Responda à pergunta: ${question}`
          : tab === 'scientific'
            ? `Pesquisa científica: responda usando os artigos exibidos, cite-os por número entre colchetes e reconheça quando a evidência for insuficiente. Pergunta: ${question}`
            : `Seção: ${conversationTabTitles[tab]}. Responda objetivamente à pergunta: ${question}`;
      const questionFactsContext = [
        buildFoodFactsContext(post),
        tab === 'scientific' ? buildScientificStudiesContext(scientificArticles) : ''
      ].filter(Boolean).join('\n\n');
      const response = await onAskFoodChat(
        post,
        sectionPrompt,
        questionFactsContext,
        null,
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
        const errorMessage =
          error instanceof Error ? error.message : 'Não foi possível enviar a pergunta.';
        setTabConversationErrors((current) => ({
          ...current,
          [tab]: errorMessage
        }));
        if (selectedFoodMatch) {
          setTabConversations((current) => ({
            ...current,
            [tab]: [
              ...(current[tab] || []),
              {
                id: `api_fallback_${tab}_${Date.now()}`,
                isFromUser: false,
                text: `A IA não conseguiu responder. Segue uma leitura limitada aos dados da API: ${buildApiFallbackSummary(tab, selectedFoodMatch)}`,
                timestampLabel: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
              }
            ]
          }));
        }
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
      setChatContextOverride(null);
      setActiveTab('chat');
      setResearchResults({});
      setResearchLoading({});
      setResearchErrors({});
      setTabDrafts({});
      setTabConversations({});
      setTabConversationLoading({});
      setTabConversationErrors({});
      setSelectedMatchKey(null);
      setApiSearchQuery('');
      setApiSearchResults([]);
      setApiSearchError(null);
      setHasSearchedApi(false);
      setReportError(null);
      setScientificQuery('');
      setScientificArticles([]);
      setScientificLoading(false);
      setScientificError(null);
      setScientificSummary(null);
      setScientificSummaryLoading(false);
      setScientificSummaryError(null);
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
    setApiSearchQuery('');
    setApiSearchResults([]);
    setApiSearchError(null);
    setHasSearchedApi(false);
    setChatContextOverride(null);
    setReportError(null);
    setScientificQuery(foodPost.name);
    setScientificArticles([]);
    setScientificLoading(false);
    setScientificError(null);
    setScientificSummary(null);
    setScientificSummaryLoading(false);
    setScientificSummaryError(null);
    setFoodContextRemoved(false);
    if (!autoResearchOnOpen) return;
    if (initialTab === 'ingredients') void runFoodResearch(initialTab, foodPost);
  }, [foodPost?.id, autoResearchOnOpen, initialTab]);

  useEffect(() => {
    if (!foodPost || !initialPrompt) return;
    const promptKey = `${foodPost.id}:${initialPrompt}`;
    if (initialPromptSentRef.current === promptKey) return;
    initialPromptSentRef.current = promptKey;
    void onSendMessage(initialPrompt, null, foodPost);
  }, [foodPost, initialPrompt, onSendMessage]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPendingFile(f);
    setPendingPreview(URL.createObjectURL(f));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() && !pendingFile) return;
    const sent = await onSendMessage(draft.trim(), pendingFile, currentFoodPost);
    if (!sent) return;
    setDraft('');
    setPendingFile(null);
    setPendingPreview(null);
  };

  const renderResearchPanel = (tab: ResearchTab, title: string) => {
    const post = currentFoodPost;
    if (!post) return null;
    const result = researchResults[tab];
    const knownIngredients = selectedFoodMatch?.ingredients.length
      ? selectedFoodMatch.ingredients
      : post.ingredients;

    return (
      <div className="space-y-3 p-3.5">
        <div>
          <h3 className="text-sm font-bold text-gray-900">{title}</h3>
          <p className="mt-0.5 text-xs text-gray-500">{post.name}</p>
        </div>

        {tab === 'composition' && post.nutritionTags.length > 0 && (
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-xs font-bold text-gray-800">Pontos identificados no alimento</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {post.nutritionTags.map((tag) => (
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
            <p className="font-semibold">Não foi possível concluir esta resposta com IA.</p>
            <p className="mt-1 break-words">{researchErrors[tab]}</p>
            {post.foodDataStatus === 'loaded' && !post.foodDataMatches?.length && (
              <p className="mt-1">A API também não encontrou um cadastro correspondente.</p>
            )}
            <button
              type="button"
              onClick={() => void runFoodResearch(tab, post)}
              className="mt-2 font-bold underline"
            >
              Tentar a IA novamente
            </button>
          </div>
        )}

        {researchErrors[tab] && selectedFoodMatch && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-3">
            <p className="text-xs font-bold text-green-900">
              Alternativa baseada na API · {selectedFoodMatch.source}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-gray-800">
              {buildApiFallbackSummary(tab, selectedFoodMatch)}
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

  const renderScientificPanel = () => {
    if (!currentFoodPost) return null;
    return (
      <div className="space-y-3 p-3.5">
        <div>
          <h3 className="text-sm font-bold text-gray-900">Pesquisa científica</h3>
          <p className="mt-0.5 text-xs text-gray-500">
            Busque estudos do Europe PMC para um alimento ou tema. A consulta é gratuita; síntese com IA é opcional.
          </p>
        </div>
        <form onSubmit={(event) => void handleScientificSearch(event)} className="flex gap-2">
          <input
            type="search"
            value={scientificQuery}
            onChange={(event) => setScientificQuery(event.target.value)}
            maxLength={120}
            aria-label="Tema da pesquisa científica"
            placeholder="Alimento ou tema"
            className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-2 text-xs outline-none focus:border-green-600"
          />
          <button
            type="submit"
            disabled={scientificLoading || !scientificQuery.trim()}
            className="shrink-0 rounded-xl bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-50"
          >
            {scientificLoading ? 'Buscando...' : 'Buscar'}
          </button>
        </form>

        {scientificLoading && (
          <p role="status" className="rounded-xl bg-green-50 p-3 text-xs text-green-800">
            Consultando estudos no Europe PMC...
          </p>
        )}
        {scientificError && (
          <div
            role={scientificArticles.length ? 'status' : 'alert'}
            className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
          >
            {scientificError}
          </div>
        )}

        {scientificArticles.map((article, index) => (
          <article key={article.id} className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-green-800">
              Estudo {index + 1} · {article.year}
            </p>
            <h4 className="mt-1 text-xs font-bold leading-relaxed text-gray-900">{article.title}</h4>
            <p className="mt-1 text-[10px] leading-relaxed text-gray-500">
              {article.authors} · {article.journal}
            </p>
            <p className="mt-2 line-clamp-5 text-xs leading-relaxed text-gray-700">{article.abstract}</p>
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex text-xs font-bold text-green-800 underline"
            >
              Ver artigo na fonte
            </a>
          </article>
        ))}

        {scientificArticles.length > 0 && (
          <div className="rounded-xl border border-green-100 bg-green-50 p-3">
            <p className="text-[10px] leading-relaxed text-green-900">
              Os resultados são referências científicas, não diagnóstico nem orientação médica individual.
            </p>
            <button
              type="button"
              onClick={() => void handleScientificSummary()}
              disabled={scientificSummaryLoading}
              className="mt-2 w-full rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-50"
            >
              {scientificSummaryLoading
                ? 'Preparando síntese...'
                : `Sintetizar estudos com IA · ${AI_ACTION_CREDIT_COST} créditos`}
            </button>
          </div>
        )}

        {scientificSummaryError && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">
            {scientificSummaryError}
          </p>
        )}
        {scientificSummary && (
          <article className="rounded-xl border border-green-200 bg-white p-3.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-green-800">
              <BookOpen className="h-4 w-4" />
              Síntese da Nutrita · confira as citações numeradas
            </h4>
            <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-gray-800">
              {scientificSummary.text}
            </p>
          </article>
        )}
        {renderTabConversation('scientific')}
      </div>
    );
  };

  const renderCoachPanel = () => {
    if (!currentFoodPost) return null;
    const coachSuggestions = [
      'Revise meus posts dos últimos 7 dias e diga quais informações faltam para avaliar minha alimentação em relação ao treino.',
      'Sugira uma opção simples de pré-treino com base nos alimentos registrados, sem presumir que eu os consumi.',
      'Quais dados nutricionais devo registrar para receber uma orientação de treino mais precisa?'
    ];
    return (
      <div className="space-y-3 p-3.5">
        <div className="rounded-xl border border-green-100 bg-green-50 p-3">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-green-900">
            <Dumbbell className="h-4 w-4" />
            Coach Fitness alimentar
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-green-900">
            A Nutrita pode considerar seus posts recentes do calendário como contexto. Publicar um alimento não confirma que você o consumiu; informe porções, horários ou objetivos quando quiser uma análise mais individualizada.
          </p>
        </div>
        <div className="space-y-2">
          {coachSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setTabDrafts((current) => ({ ...current, coach: suggestion }))}
              className="w-full rounded-xl border border-gray-200 bg-white p-3 text-left text-xs leading-relaxed text-gray-700 hover:border-green-300 hover:bg-green-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
        <p className="text-[10px] leading-relaxed text-gray-400">
          Sugestões gerais não substituem o acompanhamento de nutricionista ou profissional de educação física.
        </p>
        {renderTabConversation('coach')}
      </div>
    );
  };

  const renderApiData = () => {
    if (!currentFoodPost) return null;
    const matches = hasSearchedApi ? apiSearchResults : currentFoodPost.foodDataMatches || [];
    const visibleMatches = matches.filter(
      (match) => apiSourceFilter === 'all' || match.source === apiSourceFilter
    );
    const selectedApiRecord =
      selectedFoodMatch &&
      (apiSourceFilter === 'all' || selectedFoodMatch.source === apiSourceFilter)
        ? selectedFoodMatch
        : visibleMatches[0];
    const nutrientRows: { label: string; value: number | undefined; unit: string }[] = selectedApiRecord
      ? [
          { label: 'Calorias', value: selectedApiRecord.caloriesPer100g, unit: 'kcal' },
          { label: 'Proteína', value: selectedApiRecord.proteinGPer100g, unit: 'g' },
          { label: 'Carboidratos', value: selectedApiRecord.carbohydratesGPer100g, unit: 'g' },
          { label: 'Gorduras', value: selectedApiRecord.fatGPer100g, unit: 'g' },
          { label: 'Gordura saturada', value: selectedApiRecord.saturatedFatGPer100g, unit: 'g' },
          { label: 'Açúcares', value: selectedApiRecord.sugarsGPer100g, unit: 'g' },
          { label: 'Fibras', value: selectedApiRecord.fiberGPer100g, unit: 'g' },
          { label: 'Sódio', value: selectedApiRecord.sodiumMgPer100g, unit: 'mg' }
        ]
      : [];

    return (
      <div className="space-y-3 overflow-y-auto p-3.5">
        <div>
          <h3 className="text-sm font-bold text-gray-900">Dados nutricionais da API</h3>
          <p className="mt-0.5 text-xs text-gray-500">{currentFoodPost.name}</p>
        </div>

        <form onSubmit={handleApiSearch} className="space-y-2 rounded-xl border border-gray-200 bg-white p-2.5">
          <label htmlFor="food-api-search" className="text-xs font-semibold text-gray-700">
            Pesquisar alimento nas APIs
          </label>
          <div className="flex gap-2">
            <input
              id="food-api-search"
              type="search"
              value={apiSearchQuery}
              onChange={(event) => setApiSearchQuery(event.target.value)}
              placeholder="Ex.: feijão preto, cheeseburger..."
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-2.5 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={apiSearchLoading || !apiSearchQuery.trim()}
              aria-label="Pesquisar alimento nas APIs"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-700 text-white hover:bg-green-800 disabled:opacity-50"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-gray-600">
            Fonte dos resultados
            <select
              value={apiSourceFilter}
              disabled={apiSearchLoading}
              onChange={(event) => {
                const nextSource = event.target.value as ApiSourceFilter;
                setApiSourceFilter(nextSource);
                if (hasSearchedApi && apiSearchQuery.trim()) {
                  void searchApiRecords(apiSearchQuery.trim(), nextSource);
                  return;
                }
                const sourceRecords = (hasSearchedApi
                  ? apiSearchResults
                  : currentFoodPost.foodDataMatches || []
                ).filter((record) => nextSource === 'all' || record.source === nextSource);
                if (sourceRecords[0]) {
                  setSelectedMatchKey(`${sourceRecords[0].source}:${sourceRecords[0].externalId}`);
                }
              }}
              className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-800"
              aria-label="Filtrar resultados por API"
            >
              <option value="all">Todas as APIs</option>
              <option value="Open Food Facts">Open Food Facts</option>
              <option value="USDA FoodData">USDA FoodData</option>
            </select>
          </label>
        </form>

        {apiSearchLoading && (
          <p role="status" className="rounded-xl bg-green-50 p-3 text-xs text-green-800">
            {apiSourceFilter === 'all'
              ? 'Pesquisando Open Food Facts e USDA...'
              : `Pesquisando ${apiSourceFilter}...`}
          </p>
        )}
        {apiSearchError && (
          <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            {apiSearchError}
          </p>
        )}

        {currentFoodPost.foodDataStatus === 'loading' && !hasSearchedApi && (
          <p className="rounded-xl bg-green-50 p-3 text-xs text-green-800">Consultando Open Food Facts e USDA...</p>
        )}

        {currentFoodPost.foodDataStatus === 'error' && !hasSearchedApi && (
          <div role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
            <p>{currentFoodPost.foodDataError || 'Não foi possível consultar as bases de alimentos.'}</p>
            <button
              type="button"
              onClick={() => onLoadFoodData(currentFoodPost, true)}
              className="mt-2 font-bold underline"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {currentFoodPost.foodDataStatus === 'loaded' && matches.length === 0 && !hasSearchedApi && (
          <p className="rounded-xl border border-gray-200 bg-white p-3 text-xs text-gray-600">
            Nenhum produto correspondente foi encontrado. Não estimamos peso ou valores nutricionais.
          </p>
        )}

        {visibleMatches.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-gray-600">
              {hasSearchedApi ? 'Resultados da pesquisa' : 'Cadastros encontrados'}
            </p>
            {visibleMatches.map((match: ExternalFoodRecord) => {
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
                    selectedApiRecord?.externalId === match.externalId &&
                    selectedApiRecord.source === match.source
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

        {selectedApiRecord && (
          <article className="rounded-xl border border-gray-200 bg-white p-3.5">
            <div className="flex items-start gap-2">
              {selectedApiRecord.imageUrl && (
                <img
                  src={selectedApiRecord.imageUrl}
                  alt=""
                  className="h-14 w-14 rounded-lg object-cover"
                />
              )}
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-gray-900">{selectedApiRecord.name}</h4>
                <p className="mt-0.5 text-xs text-gray-500">
                  {selectedApiRecord.brand} · {selectedApiRecord.source}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  Peso/porção: {selectedApiRecord.quantity || 'não informado'}
                  {selectedApiRecord.nutriScore ? ` · Nutri-Score ${selectedApiRecord.nutriScore}` : ''}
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

            {selectedApiRecord.ingredients.length > 0 && (
              <p className="mt-3 text-xs leading-relaxed text-gray-700">
                <strong>Ingredientes:</strong> {selectedApiRecord.ingredients.join(', ')}
              </p>
            )}
            {selectedApiRecord.allergens?.length ? (
              <p className="mt-2 text-xs leading-relaxed text-amber-800">
                <strong>Alérgenos declarados:</strong> {selectedApiRecord.allergens.join(', ')}
              </p>
            ) : null}
            <p className="mt-3 border-t border-gray-100 pt-2 text-[10px] text-gray-500">
              Dados conforme o cadastro da fonte. Valores ausentes não foram estimados; a porção do produto pode diferir de 100 g.
            </p>
            <button
              type="button"
              onClick={() => useApiRecordInChat(selectedApiRecord)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800"
            >
              <MessageCircle className="h-4 w-4" />
              Analisar e conversar no chat
            </button>
          </article>
        )}
        {renderTabConversation('data')}
      </div>
    );
  };

  const handleDownloadReport = async () => {
    const post = currentFoodPost;
    if (!post || isDownloadingReport) return;
    setIsDownloadingReport(true);
    setReportError(null);
    try {
      const researchTabs: ResearchTab[] = ['composition', 'ingredients', 'diseases'];
      const research = await Promise.all(
        researchTabs.map((tab) => runFoodResearch(tab, post))
      );
      let apiMatches = [...(post.foodDataMatches || []), ...apiSearchResults];
      let apiError = post.foodDataError;
      if (post.foodDataStatus !== 'loaded') {
        const fetchedMatches = await onLoadFoodData(
          post,
          post.foodDataStatus === 'error'
        );
        if (fetchedMatches) {
          apiMatches = [...apiMatches, ...fetchedMatches].filter(
            (match, index, matches) =>
              matches.findIndex(
                (candidate) =>
                  candidate.source === match.source &&
                  candidate.externalId === match.externalId
              ) === index
          );
          apiError = undefined;
        } else {
          apiError = post.foodDataError || 'A consulta à API não foi concluída.';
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
        : `Ingredientes informados no post, sem confirmação da API: ${post.ingredients.join(', ') || 'não informados'}`;
      const chatHistory = messages
        .map((message) => `${message.isFromUser ? 'Usuário' : 'Assistente'} (${message.timestampLabel}): ${message.text}`)
        .join('\n\n');
      const report = [
        `RELATÓRIO INFORMATIVO DO ALIMENTO`,
        `Alimento em foco: ${post.name}`,
        `Gerado em: ${new Date().toLocaleString('pt-BR')}`,
        `Imagem anexada como contexto: ${post.imageUrl ? 'sim' : 'não'}`,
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
      const fileSlug = post.name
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
    const post = currentFoodPost;
    if (!post?.imageUrl) return;
    setActiveTab('chat');
    onSendMessage(
      `Descreva objetivamente o que aparece na imagem de ${post.name} (aparência, camadas, preparo e ingredientes visíveis). Separe observações visuais de ingredientes que não podem ser confirmados e explique os pontos de atenção sem inventar calorias, peso ou composição.`,
      post.imageUrl,
      post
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

        {currentFoodPost && (
          <>
            <section className="flex shrink-0 items-center gap-2.5 border-b border-gray-200 bg-white px-3 py-2">
              {currentFoodPost.imageUrl ? (
                <img
                  src={currentFoodPost.imageUrl}
                  alt={`Imagem anexada: ${currentFoodPost.name}`}
                  className="h-12 w-12 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-green-50 text-green-700">
                  <Database className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-green-700">
                  {currentFoodPost.imageUrl ? 'Imagem anexada · alimento em foco' : 'Dados da API · alimento em foco'}
                </p>
                <p className="truncate text-xs font-bold text-gray-900">{currentFoodPost.name}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFoodContextRemoved(true);
                  setChatContextOverride(null);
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
                  disabled={isThinking || !currentFoodPost.imageUrl}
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
                    currentFoodPost.foodDataStatus === 'loading' ||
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
              aria-label="Informações, pesquisa e coach alimentar"
              className="grid shrink-0 grid-cols-7 border-b border-gray-200 bg-white"
            >
              {([
                ['composition', 'Composição', Sparkles],
                ['ingredients', 'Ingredientes', Leaf],
                ['diseases', 'Doenças', HeartPulse],
                ['scientific', 'Pesquisa', BookOpen],
                ['coach', 'Fitness', Dumbbell],
                ['chat', 'Chat', MessageCircle],
                ['data', 'Dados', Database]
              ] as const).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab}
                  aria-label={
                    tab === 'diseases'
                      ? 'Doenças relacionadas'
                      : tab === 'scientific'
                        ? 'Pesquisa científica'
                        : tab === 'coach'
                          ? 'Coach Fitness'
                          : label
                  }
                  title={
                    tab === 'diseases'
                      ? 'Doenças relacionadas'
                      : tab === 'scientific'
                        ? 'Pesquisa científica'
                        : tab === 'coach'
                          ? 'Coach Fitness'
                          : label
                  }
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
        ) : activeTab === 'scientific' ? (
          <div className="min-h-0 flex-1 overflow-y-auto">{renderScientificPanel()}</div>
        ) : activeTab === 'coach' ? (
          <div className="min-h-0 flex-1 overflow-y-auto">{renderCoachPanel()}</div>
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

              <div className="flex flex-wrap items-center gap-1.5 px-4 pb-1 text-[9px] text-gray-500">
                <span>Exemplos:</span>
                <button
                  type="button"
                  onClick={() => setDraft('Pesquise feijão preto')}
                  className="rounded-full bg-white px-2 py-1 font-medium hover:bg-green-50"
                >
                  Pesquise feijão preto
                </button>
                <button
                  type="button"
                  onClick={() => setDraft('Compare aveia e granola')}
                  className="rounded-full bg-white px-2 py-1 font-medium hover:bg-green-50"
                >
                  Compare aveia e granola
                </button>
              </div>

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
                  placeholder="Pergunte ou pesquise um alimento nas APIs..."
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
          {activeTab !== 'chat' && currentFoodPost && (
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
