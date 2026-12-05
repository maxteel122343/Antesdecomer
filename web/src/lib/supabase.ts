import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import type {
  CommentCategory,
  CreditPackage,
  DecisionType,
  FoodComment,
  FoodPost,
  PixPaymentState,
  PixTransaction
} from '../types';

export const INITIAL_FREE_CREDITS = 50;
export const AI_ACTION_CREDIT_COST = 5;

export const DEFAULT_CREDIT_PACKAGES: CreditPackage[] = [
  {
    id: 'pkg_5',
    name: 'Pacote Inicial',
    description: '10 análises de alimentos com IA',
    price: 5,
    creditsAmount: 50,
    bonusLabel: null
  },
  {
    id: 'pkg_20',
    name: 'Pacote Popular',
    description: '50 análises de alimentos com IA',
    price: 20,
    creditsAmount: 250,
    bonusLabel: '+25% créditos'
  },
  {
    id: 'pkg_50',
    name: 'Pacote Pro',
    description: '150 análises de alimentos com IA',
    price: 50,
    creditsAmount: 750,
    bonusLabel: '+50% créditos'
  }
];

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || 'https://njiirklbznqexqkittsb.supabase.co';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) && Boolean(supabaseAnonKey) && !supabaseAnonKey.startsWith('YOUR_');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    })
  : null;

export async function signInWeb(email: string, password: string) {
  if (!supabase) throw new Error('Configure VITE_SUPABASE_ANON_KEY no arquivo .env.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUpWeb(email: string, password: string, displayName: string) {
  if (!supabase) throw new Error('Configure VITE_SUPABASE_ANON_KEY no arquivo .env.');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } }
  });
  if (error) throw error;
  if (data.user) {
    await supabase.from('profiles').upsert({
      id: data.user.id,
      display_name: displayName || email.split('@')[0],
      points: 0,
      credits: INITIAL_FREE_CREDITS
    });
  }
  return data;
}

export async function signOutWeb() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function uploadFoodScanImage(file: File): Promise<string | null> {
  if (!supabase) return null;
  const ext = file.name.split('.').pop() || 'jpg';
  const fileName = `web_scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from('food-scans').upload(fileName, file, {
    upsert: true,
    contentType: file.type || 'image/jpeg'
  });
  if (error) return null;
  const { data } = supabase.storage.from('food-scans').getPublicUrl(fileName);
  return data.publicUrl;
}

export async function saveFoodScanPost(post: FoodPost, user: User | null) {
  if (!supabase) return;
  await supabase.from('food_scans').insert({
    user_id: user?.id ?? null,
    food_id: post.id,
    detected_name: post.name,
    image_url: post.imageUrl,
    detected_ingredients: post.ingredients,
    nutrition_tags: post.nutritionTags,
    ai_description: post.description,
    author_name: post.authorName,
    author_handle: post.authorHandle,
    likes_count: post.likesCount,
    comments_count: post.totalCommentsCount,
    calories_kcal: post.caloriesKcal ?? null,
    sodium_mg: post.sodiumMg ?? null
  });
}

export async function fetchRemoteFoodPosts(): Promise<FoodPost[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('food_scans')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(15);
  if (error || !data) return [];

  return data.map((row) => ({
    id: row.food_id || row.id,
    name: row.detected_name,
    description: row.ai_description || 'Escaneado pela comunidade',
    authorName: row.author_name || 'Comunidade',
    authorHandle: row.author_handle || '@comunidade',
    postedTimeAgo: 'recente',
    imageUrl: row.image_url || '/images/burger.jpg',
    nutritionTags: row.nutrition_tags || [],
    ingredients: row.detected_ingredients || [],
    caloriesKcal: row.calories_kcal ?? undefined,
    sodiumMg: row.sodium_mg ?? undefined,
    likesCount: row.likes_count ?? 0,
    isLiked: false,
    totalCommentsCount: row.comments_count ?? 0,
    similarPhotos: [
      {
        id: `sim_${row.id}`,
        label: row.detected_name,
        imageUrl: row.image_url || '/images/burger.jpg',
        isSelected: true
      }
    ],
    comments: []
  }));
}

export async function fetchCommentsForFood(foodId: string): Promise<FoodComment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('comments')
    .select('*')
    .eq('food_id', foodId)
    .order('decisor_count', { ascending: false });
  if (error || !data) return [];

  const repliesByParent = new Map<string, typeof data>();
  data.filter((c) => c.parent_comment_id).forEach((r) => {
    const list = repliesByParent.get(r.parent_comment_id) || [];
    list.push(r);
    repliesByParent.set(r.parent_comment_id, list);
  });

  return data
    .filter((c) => !c.parent_comment_id)
    .map((c) => ({
      id: c.id,
      foodId: c.food_id,
      category: (c.category as CommentCategory) || 'critical',
      authorName: c.author_name,
      authorHandle: c.author_name.toLowerCase().replace(/\s+/g, '.'),
      authorInitials: c.author_name.slice(0, 2).toUpperCase(),
      avatarBg: '#455A64',
      timeAgo: 'recente',
      text: c.content,
      likesCount: c.likes_count ?? 0,
      isLiked: false,
      decisorCount: c.decisor_count ?? 0,
      isMarkedDecisor: false,
      decisorAvatars: [],
      replies: (repliesByParent.get(c.id) || []).map((r) => ({
        id: r.id,
        commentId: c.id,
        authorName: r.author_name,
        text: r.content,
        timeAgo: 'agora'
      }))
    }));
}

export async function insertRemoteComment(
  foodId: string,
  authorName: string,
  category: CommentCategory,
  content: string,
  user: User | null,
  parentCommentId?: string
): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('comments')
    .insert({
      food_id: foodId,
      user_id: user?.id ?? null,
      author_name: authorName,
      category,
      content,
      decisor_count: parentCommentId ? 0 : 1,
      likes_count: parentCommentId ? 0 : 1,
      parent_comment_id: parentCommentId ?? null
    })
    .select('id')
    .single();
  if (error) return null;
  return data?.id ?? null;
}

export async function persistPostLike(postId: string, newCount: number, liked: boolean, user: User | null) {
  if (!supabase) return;
  await supabase.from('food_scans').update({ likes_count: newCount }).eq('food_id', postId);
  if (user) {
    if (liked) {
      await supabase.from('post_likes').upsert({ user_id: user.id, post_id: postId });
    } else {
      await supabase.from('post_likes').delete().eq('user_id', user.id).eq('post_id', postId);
    }
  }
}

export async function persistCommentLike(commentId: string, newCount: number, liked: boolean, user: User | null) {
  if (!supabase) return;
  await supabase.from('comments').update({ likes_count: newCount }).eq('id', commentId);
  if (user) {
    if (liked) {
      await supabase.from('comment_likes').upsert({ user_id: user.id, comment_id: commentId });
    } else {
      await supabase.from('comment_likes').delete().eq('user_id', user.id).eq('comment_id', commentId);
    }
  }
}

export async function persistCommentDecisor(
  commentId: string,
  newCount: number,
  marked: boolean,
  user: User | null,
  authorName: string
) {
  if (!supabase) return;
  await supabase.from('comments').update({ decisor_count: newCount }).eq('id', commentId);
  if (user) {
    if (marked) {
      await supabase
        .from('comment_decisors')
        .upsert({ user_id: user.id, comment_id: commentId, author_name: authorName });
    } else {
      await supabase.from('comment_decisors').delete().eq('user_id', user.id).eq('comment_id', commentId);
    }
  }
}

export async function persistDecision(post: FoodPost, decision: DecisionType, user: User | null) {
  if (!supabase || !user) return;
  await supabase.from('decisions').upsert(
    {
      user_id: user.id,
      food_id: post.id,
      food_name: post.name,
      decision,
      image_url: post.imageUrl,
      nutrition_tags: post.nutritionTags
    },
    { onConflict: 'user_id,food_id' }
  );
}

export async function persistPreference(key: string, value: string, user: User | null) {
  if (!supabase || !user) return;
  await supabase.from('user_preferences').upsert(
    { user_id: user.id, preference_key: key, preference_value: value },
    { onConflict: 'user_id,preference_key' }
  );
}

export async function fetchProfileCredits(userId: string): Promise<number | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data || typeof data.credits !== 'number') return null;
  return data.credits;
}

export async function consumeAiCreditsWeb(
  user: User | null,
  cost: number = AI_ACTION_CREDIT_COST
): Promise<{ ok: boolean; remaining: number; insufficient?: boolean }> {
  const localCurrent = Number(localStorage.getItem('ea_credits') ?? String(INITIAL_FREE_CREDITS));

  if (!supabase || !user) {
    if (localCurrent < cost) {
      return { ok: false, remaining: localCurrent, insufficient: true };
    }
    const next = localCurrent - cost;
    localStorage.setItem('ea_credits', String(next));
    return { ok: true, remaining: next };
  }

  const { data, error } = await supabase.rpc('consume_ai_credits', { p_cost: cost });
  if (error) {
    const msg = error.message || '';
    if (msg.includes('INSUFFICIENT_CREDITS')) {
      return { ok: false, remaining: 0, insufficient: true };
    }
    if (localCurrent < cost) {
      return { ok: false, remaining: localCurrent, insufficient: true };
    }
    const next = localCurrent - cost;
    localStorage.setItem('ea_credits', String(next));
    return { ok: true, remaining: next };
  }

  const remaining = typeof data === 'number' ? data : Math.max(0, localCurrent - cost);
  localStorage.setItem('ea_credits', String(remaining));
  return { ok: true, remaining };
}

export async function fetchCreditPackagesWeb(): Promise<CreditPackage[]> {
  if (!supabase) return DEFAULT_CREDIT_PACKAGES;
  const { data, error } = await supabase
    .from('credit_packages')
    .select('*')
    .eq('is_active', true)
    .order('price', { ascending: true });
  if (error || !data || data.length === 0) return DEFAULT_CREDIT_PACKAGES;
  return data.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    description: String(row.description || ''),
    price: Number(row.price),
    creditsAmount: Number(row.credits_amount),
    bonusLabel: row.bonus_label ? String(row.bonus_label) : null
  }));
}

export async function fetchTransactionsWeb(userId: string): Promise<PixTransaction[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    packageId: String(row.package_id || ''),
    mercadopagoPaymentId: row.mercadopago_payment_id ?? null,
    status: String(row.status || 'pending'),
    amount: Number(row.amount ?? 0),
    credits: Number(row.credits ?? 0),
    qrCode: row.qr_code ?? null,
    qrCodeBase64: row.qr_code_base64 ?? null,
    expiresAt: row.expires_at ?? null,
    createdAt: row.created_at ?? null
  }));
}

export async function createPixPaymentWeb(packageId: string): Promise<PixPaymentState> {
  if (!supabase) {
    throw new Error('Configure VITE_SUPABASE_ANON_KEY para gerar pagamento PIX.');
  }
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    throw new Error('Faça login ou crie uma conta para depositar créditos via PIX.');
  }
  const { data, error } = await supabase.functions.invoke('create-pix-payment', {
    body: { package_id: packageId }
  });
  if (error) {
    throw new Error(error.message || 'Erro ao gerar PIX no Mercado Pago.');
  }
  if (!data || data.error) {
    throw new Error(data?.error || 'Resposta inválida ao gerar PIX.');
  }
  return {
    transactionId: String(data.transaction_id),
    packageId: String(data.package_id || packageId),
    amount: Number(data.amount),
    credits: Number(data.credits),
    status: String(data.status || 'pending'),
    qrCode: String(data.qr_code || ''),
    qrCodeBase64: data.qr_code_base64 ? String(data.qr_code_base64) : null,
    expiresAt: data.expires_at ? String(data.expires_at) : null
  };
}

export async function checkPixStatusWeb(
  transactionId: string
): Promise<{ status: string; credits?: number }> {
  if (!supabase) return { status: 'pending' };
  const { data, error } = await supabase.functions.invoke('check-pix-status', {
    body: { transaction_id: transactionId }
  });
  if (error || !data) return { status: 'pending' };
  return {
    status: String(data.status || 'pending'),
    credits: typeof data.credits === 'number' ? data.credits : undefined
  };
}

