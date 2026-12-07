import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import type {
  CommentCategory,
  CreditPackage,
  DecisionType,
  FoodComment,
  FoodCalendarEntry,
  FitnessNutritionData,
  FoodPost,
  PixPaymentState,
  PixTransaction
} from '../types';

export const INITIAL_FREE_CREDITS = 150;
export const AI_ACTION_CREDIT_COST = 5;

export const DEFAULT_CREDIT_PACKAGES: CreditPackage[] = [
  {
    id: 'pkg_5',
    name: 'Pacote Inicial',
    description: '10 análises com IA',
    price: 5,
    creditsAmount: 50,
    bonusLabel: null
  },
  {
    id: 'pkg_20',
    name: 'Pacote Popular',
    description: '50 análises com IA',
    price: 20,
    creditsAmount: 250,
    bonusLabel: '+25% créditos'
  },
  {
    id: 'pkg_50',
    name: 'Pacote Pro',
    description: '150 análises com IA',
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
      points: 0
    });
  }
  return data;
}

export async function signOutWeb() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function uploadFoodScanImage(file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase não está configurado para publicar imagens.');
  const ext = file.name.split('.').pop() || 'jpg';
  const fileName = `web_scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from('food-scans').upload(fileName, file, {
    upsert: true,
    contentType: file.type || 'image/jpeg'
  });
  if (error) throw new Error(`Não foi possível enviar a imagem: ${error.message}`);
  const { data } = supabase.storage.from('food-scans').getPublicUrl(fileName);
  return data.publicUrl;
}

export async function uploadProfileAvatar(file: File, user: User): Promise<User> {
  if (!supabase) throw new Error('O armazenamento de perfil não está configurado.');
  const extensions: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif'
  };
  const extension = extensions[file.type];
  if (!extension) throw new Error('Use uma imagem JPG, PNG, WEBP ou GIF.');
  if (file.size > 5 * 1024 * 1024) throw new Error('A foto deve ter no máximo 5 MB.');

  const filePath = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from('profile-avatars')
    .upload(filePath, file, { contentType: file.type, cacheControl: '3600' });
  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage.from('profile-avatars').getPublicUrl(filePath);
  const avatarUrl = urlData.publicUrl;
  const { data, error: authError } = await supabase.auth.updateUser({
    data: { avatar_url: avatarUrl }
  });
  if (authError) throw authError;
  if (!data.user) throw new Error('A foto foi enviada, mas o perfil não foi atualizado.');

  const displayName =
    (data.user.user_metadata?.display_name as string | undefined) ||
    data.user.email?.split('@')[0] ||
    'Usuário';
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', user.id);
  if (profileError) throw profileError;

  const { error: postsError } = await supabase
    .from('food_scans')
    .update({
      author_avatar_url: avatarUrl,
      author_name: displayName,
      author_handle: `@${displayName.toLowerCase().replace(/\s+/g, '.')}`
    })
    .eq('user_id', user.id);
  if (postsError) throw postsError;

  return data.user;
}

export async function saveFoodScanPost(post: FoodPost, user: User | null): Promise<void> {
  if (!supabase) throw new Error('Supabase não está configurado para publicar posts.');
  if (!user) throw new Error('Entre na sua conta para publicar na comunidade.');

  const caloriesKcal =
    post.caloriesKcal === undefined || !Number.isFinite(post.caloriesKcal)
      ? null
      : Math.round(post.caloriesKcal);
  const sodiumMg =
    post.sodiumMg === undefined || !Number.isFinite(post.sodiumMg)
      ? null
      : Math.round(post.sodiumMg);

  const { error: foodError } = await supabase.from('foods').insert({
    id: post.id,
    name: post.name,
    description: post.description,
    image_url: post.imageUrl,
    ingredients: post.ingredients,
    nutrition_tags: post.nutritionTags,
    calories_kcal: caloriesKcal,
    sodium_mg: sodiumMg
  });
  if (foodError && foodError.code !== '23505') throw foodError;

  const { error } = await supabase.from('food_scans').insert({
    id: post.communityPostId,
    created_at: post.createdAt || new Date().toISOString(),
    user_id: user.id,
    food_id: post.id,
    detected_name: post.detectedName || post.name,
    image_url: post.imageUrl,
    detected_ingredients: post.ingredients,
    nutrition_tags: post.nutritionTags,
    ai_description: post.analysisDescription || post.description,
    resnet_labels: post.analysisLabels || [],
    user_title: post.userTitle || post.name,
    user_description: post.userDescription || post.description,
    author_name: post.authorName,
    author_handle: post.authorHandle,
    author_avatar_url: post.authorAvatarUrl ?? null,
    likes_count: post.likesCount,
    comments_count: post.totalCommentsCount,
    calories_kcal: caloriesKcal,
    sodium_mg: sodiumMg
  });
  if (error) throw error;
}

export async function persistFitnessNutritionForPost(
  postId: string,
  nutrition: FitnessNutritionData
): Promise<void> {
  if (!supabase) throw new Error('Supabase não está configurado.');
  const { error } = await supabase.rpc('save_food_scan_fitness_nutrition', {
    p_post_id: postId,
    p_calories_kcal: nutrition.caloriesKcalPer100g,
    p_protein_g: nutrition.proteinGPer100g,
    p_carbohydrates_g: nutrition.carbohydratesGPer100g,
    p_fat_g: nutrition.fatGPer100g
  });
  if (error) throw error;
}

export async function fetchRemoteFoodPosts(limit = 15): Promise<FoodPost[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('food_scans')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  if (!data) return [];

  return data.map((row) => {
    const storedMacros = [
      row.calories_kcal,
      row.protein_g,
      row.carbohydrates_g,
      row.fat_g
    ];
    const fitnessNutrition =
      row.fitness_nutrition_estimated &&
      storedMacros.every((value) => value !== null && value !== undefined && Number.isFinite(Number(value)))
        ? {
            caloriesKcalPer100g: Number(row.calories_kcal),
            proteinGPer100g: Number(row.protein_g),
            carbohydratesGPer100g: Number(row.carbohydrates_g),
            fatGPer100g: Number(row.fat_g)
          }
        : undefined;

    return {
      id: row.food_id || row.id,
      communityPostId: row.id,
      name: row.user_title || row.detected_name,
      description: row.user_description || row.ai_description || 'Escaneado pela comunidade',
      detectedName: row.detected_name,
      analysisDescription: row.ai_description || undefined,
      analysisLabels: row.resnet_labels || [],
      userTitle: row.user_title || undefined,
      userDescription: row.user_description || undefined,
      authorName: row.author_name || 'Comunidade',
      authorHandle: row.author_handle || '@comunidade',
      authorId: row.user_id ?? undefined,
      authorAvatarUrl: row.author_avatar_url ?? undefined,
      postedTimeAgo: 'recente',
      createdAt: row.created_at ? String(row.created_at) : undefined,
      imageUrl: row.image_url || '',
      nutritionTags: row.nutrition_tags || [],
      ingredients: row.detected_ingredients || [],
      caloriesKcal: row.calories_kcal ?? undefined,
      sodiumMg: row.sodium_mg ?? undefined,
      fitnessNutrition,
      fitnessNutritionEstimated: Boolean(row.fitness_nutrition_estimated),
      likesCount: row.likes_count ?? 0,
      isLiked: false,
      totalCommentsCount: row.comments_count ?? 0,
      isCommunityPost: true,
      similarityStatus: 'idle' as const,
      similarPhotos: [
        {
          id: `sim_${row.id}`,
          label: row.detected_name,
          imageUrl: row.image_url || '',
          isSelected: true
        }
      ],
      comments: []
    };
  });
}

export async function fetchFoodCalendarEntries(userId: string): Promise<FoodCalendarEntry[]> {
  if (!supabase) throw new Error('Supabase não está configurado.');
  if (!userId) throw new Error('Entre na sua conta para carregar o calendário.');

  const entries: FoodCalendarEntry[] = [];
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from('food_scans')
      .select('id, user_title, detected_name, created_at, image_url, calories_kcal, protein_g, carbohydrates_g, fat_g')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;

    const rows = data || [];
    for (const row of rows) {
      const createdAt = row.created_at ? String(row.created_at) : '';
      if (!createdAt || !Number.isFinite(Date.parse(createdAt))) {
        throw new Error('Um post do calendário está sem uma data de publicação válida.');
      }
      const numericValue = (value: unknown): number | undefined => {
        if (value === null || value === undefined || value === '') return undefined;
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : undefined;
      };

      entries.push({
        id: String(row.id),
        title: String(row.user_title || row.detected_name || 'Alimento'),
        createdAt,
        imageUrl: String(row.image_url || ''),
        caloriesKcal: numericValue(row.calories_kcal),
        proteinG: numericValue(row.protein_g),
        carbohydratesG: numericValue(row.carbohydrates_g),
        fatG: numericValue(row.fat_g)
      });
    }

    if (rows.length < pageSize) break;
    offset += pageSize;
  }

  return entries;
}

export async function deleteFoodScanPost(postId: string): Promise<string | null> {
  if (!supabase) throw new Error('Supabase não está configurado.');
  const { data, error } = await supabase.rpc('delete_food_scan_post', { p_post_id: postId });
  if (error) throw error;

  const imageUrl = (data as { image_url?: unknown } | null)?.image_url;
  if (typeof imageUrl !== 'string' || !imageUrl) return null;

  const publicPath = '/storage/v1/object/public/food-scans/';
  let url: URL;
  try {
    url = new URL(imageUrl);
  } catch {
    return null;
  }
  const pathStart = url.pathname.indexOf(publicPath);
  if (pathStart === -1) return null;

  let objectPath: string;
  try {
    objectPath = decodeURIComponent(url.pathname.slice(pathStart + publicPath.length));
  } catch {
    return 'O caminho da imagem está malformado.';
  }
  if (!objectPath) return null;

  const { error: storageError } = await supabase.storage.from('food-scans').remove([objectPath]);
  return storageError?.message ?? null;
}

export async function fetchCommentsForFood(foodId: string, userId?: string): Promise<FoodComment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('comments')
    .select('*')
    .eq('food_id', foodId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (!data) return [];

  const topLevelComments = data.filter((comment) => !comment.parent_comment_id);
  const topLevelIds = topLevelComments.map((comment) => comment.id);
  const [likesResult, decisorsResult] = userId && topLevelIds.length
    ? await Promise.all([
        supabase
          .from('comment_likes')
          .select('comment_id')
          .eq('user_id', userId)
          .in('comment_id', topLevelIds),
        supabase
          .from('comment_decisors')
          .select('comment_id')
          .eq('user_id', userId)
          .in('comment_id', topLevelIds)
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (likesResult.error) throw likesResult.error;
  if (decisorsResult.error) throw decisorsResult.error;
  const likedCommentIds = new Set((likesResult.data ?? []).map((like) => like.comment_id));
  const markedDecisorIds = new Set((decisorsResult.data ?? []).map((decisor) => decisor.comment_id));

  const repliesByParent = new Map<string, typeof data>();
  data.filter((c) => c.parent_comment_id).forEach((r) => {
    const list = repliesByParent.get(r.parent_comment_id) || [];
    list.push(r);
    repliesByParent.set(r.parent_comment_id, list);
  });

  return topLevelComments.map((c) => ({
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
      isLiked: likedCommentIds.has(c.id),
      decisorCount: c.decisor_count ?? 0,
      isMarkedDecisor: markedDecisorIds.has(c.id),
      isCurrentUser: Boolean(userId && c.user_id === userId),
      decisorAvatars: [],
      replies: [...(repliesByParent.get(c.id) || [])].reverse().map((r) => ({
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
): Promise<string> {
  if (!supabase) throw new Error('O serviço de comentários está indisponível.');
  if (!user) throw new Error('Entre na sua conta para publicar comentários e respostas.');
  const { data, error } = await supabase
    .from('comments')
    .insert({
      food_id: foodId,
      user_id: user.id,
      author_name: authorName,
      category,
      content,
      decisor_count: 0,
      likes_count: 0,
      parent_comment_id: parentCommentId ?? null
    })
    .select('id')
    .single();
  if (error) throw new Error(`Não foi possível publicar o comentário: ${error.message}`);
  if (!data?.id) throw new Error('Não foi possível confirmar a publicação do comentário.');
  return data.id;
}

export async function fetchPostLikeStats(
  postIds: string[],
  userId?: string
): Promise<Record<string, { count: number; isLiked: boolean }>> {
  const uniquePostIds = [...new Set(postIds)];
  if (!supabase || uniquePostIds.length === 0) return {};

  const stats: Record<string, { count: number; isLiked: boolean }> = {};
  const pageSize = 1000;
  let offset = 0;
  let pageLength = 0;

  do {
    const { data, error } = await supabase
      .from('post_likes')
      .select('post_id, user_id')
      .in('post_id', uniquePostIds)
      .order('created_at', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;

    pageLength = data?.length ?? 0;
    for (const like of data ?? []) {
      const current = stats[like.post_id] ?? { count: 0, isLiked: false };
      stats[like.post_id] = {
        count: current.count + 1,
        isLiked: current.isLiked || Boolean(userId && like.user_id === userId)
      };
    }
    offset += pageSize;
  } while (pageLength === pageSize);

  return stats;
}

export async function persistPostLike(
  postId: string,
  newCount: number,
  liked: boolean,
  user: User | null
) {
  if (!supabase) throw new Error('Supabase não está configurado.');
  if (!user) throw new Error('Entre na sua conta para curtir posts.');

  const { error: countError } = await supabase
    .from('food_scans')
    .update({ likes_count: newCount })
    .eq('food_id', postId);
  if (countError) throw countError;

  const { error } = liked
    ? await supabase
        .from('post_likes')
        .upsert({ user_id: user.id, post_id: postId }, { onConflict: 'user_id,post_id' })
    : await supabase.from('post_likes').delete().eq('user_id', user.id).eq('post_id', postId);
  if (error) {
    const previousCount = liked ? Math.max(0, newCount - 1) : newCount + 1;
    const { error: rollbackError } = await supabase
      .from('food_scans')
      .update({ likes_count: previousCount })
      .eq('food_id', postId);
    if (rollbackError) {
      throw new Error(`${error.message}; também não foi possível reverter a contagem: ${rollbackError.message}`);
    }
    throw error;
  }
}

export async function fetchFoodAteLikeStats(
  foodIds: string[]
): Promise<Record<string, { count: number; hasEaten: boolean }>> {
  const uniqueFoodIds = [...new Set(foodIds)];
  if (!supabase || uniqueFoodIds.length === 0) return {};

  const { data, error } = await supabase.rpc('get_food_ate_like_stats', {
    food_ids: uniqueFoodIds
  });
  if (error) throw error;

  const stats: Record<string, { count: number; hasEaten: boolean }> = {};
  for (const row of data ?? []) {
    stats[row.food_id] = {
      count: Number(row.ate_count),
      hasEaten: row.has_eaten
    };
  }
  return stats;
}

export async function fetchFoodDecisionStats(
  foodIds: string[]
): Promise<Record<string, { good: number; bad: number }>> {
  const uniqueFoodIds = [...new Set(foodIds)];
  if (!supabase || uniqueFoodIds.length === 0) return {};

  const stats: Record<string, { good: number; bad: number }> = {};
  const pageSize = 1000;
  let offset = 0;
  let pageLength = 0;

  do {
    const { data, error } = await supabase
      .from('decisions')
      .select('food_id, decision')
      .in('food_id', uniqueFoodIds)
      .range(offset, offset + pageSize - 1);
    if (error) throw error;

    pageLength = data?.length ?? 0;
    for (const row of data ?? []) {
      const foodId = row.food_id as string;
      const decision = row.decision as DecisionType;
      const foodStats = stats[foodId] ?? { good: 0, bad: 0 };
      if (decision === 'good') foodStats.good += 1;
      if (decision === 'bad') foodStats.bad += 1;
      stats[foodId] = foodStats;
    }

    offset += pageSize;
  } while (pageLength === pageSize);

  return stats;
}

export async function persistFoodAteLike(
  foodId: string,
  userId: string,
  hasEaten: boolean
): Promise<number> {
  if (!supabase) throw new Error('Supabase não está configurado.');

  if (hasEaten) {
    const { error } = await supabase.from('food_ate_likes').insert({ food_id: foodId, user_id: userId });
    if (error && error.code !== '23505') throw error;
  } else {
    const { error } = await supabase
      .from('food_ate_likes')
      .delete()
      .eq('food_id', foodId)
      .eq('user_id', userId);
    if (error) throw error;
  }

  const stats = await fetchFoodAteLikeStats([foodId]);
  return stats[foodId]?.count ?? 0;
}

export async function persistCommentLike(commentId: string, newCount: number, liked: boolean, user: User | null) {
  if (!supabase) throw new Error('Supabase não está configurado.');
  if (!user) throw new Error('Entre na sua conta para marcar comentários como úteis.');

  const { error: countError } = await supabase
    .from('comments')
    .update({ likes_count: newCount })
    .eq('id', commentId);
  if (countError) throw countError;

  const { error } = liked
    ? await supabase
        .from('comment_likes')
        .upsert({ user_id: user.id, comment_id: commentId }, { onConflict: 'user_id,comment_id' })
    : await supabase.from('comment_likes').delete().eq('user_id', user.id).eq('comment_id', commentId);
  if (error) {
    const previousCount = liked ? Math.max(0, newCount - 1) : newCount + 1;
    const { error: rollbackError } = await supabase
      .from('comments')
      .update({ likes_count: previousCount })
      .eq('id', commentId);
    if (rollbackError) {
      throw new Error(`${error.message}; também não foi possível reverter a contagem: ${rollbackError.message}`);
    }
    throw error;
  }
}

export async function persistCommentDecisor(
  commentId: string,
  newCount: number,
  marked: boolean,
  user: User | null,
  authorName: string
) {
  if (!supabase) throw new Error('Supabase não está configurado.');
  if (!user) throw new Error('Entre na sua conta para avaliar comentários.');

  const { error: countError } = await supabase
    .from('comments')
    .update({ decisor_count: newCount })
    .eq('id', commentId);
  if (countError) throw countError;

  const { error } = marked
    ? await supabase
        .from('comment_decisors')
        .upsert(
          { user_id: user.id, comment_id: commentId, author_name: authorName },
          { onConflict: 'user_id,comment_id' }
        )
    : await supabase.from('comment_decisors').delete().eq('user_id', user.id).eq('comment_id', commentId);
  if (error) {
    const previousCount = marked ? Math.max(0, newCount - 1) : newCount + 1;
    const { error: rollbackError } = await supabase
      .from('comments')
      .update({ decisor_count: previousCount })
      .eq('id', commentId);
    if (rollbackError) {
      throw new Error(`${error.message}; também não foi possível reverter a contagem: ${rollbackError.message}`);
    }
    throw error;
  }
}

export async function persistDecision(post: FoodPost, decision: DecisionType, user: User | null) {
  if (!supabase || !user) return;
  const { error } = await supabase.from('decisions').upsert(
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
  if (error) throw error;
}

export async function persistPreference(key: string, value: string, user: User | null) {
  if (!supabase || !user) return;
  await supabase.from('user_preferences').upsert(
    { user_id: user.id, preference_key: key, preference_value: value },
    { onConflict: 'user_id,preference_key' }
  );
}

export async function fetchProfileCredits(userId: string): Promise<number> {
  if (!supabase) throw new Error('Supabase não está configurado.');
  const { data, error } = await supabase
    .from('profiles')
    .select('credits')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data || typeof data.credits !== 'number' || data.credits < 0) {
    throw new Error('Saldo de créditos não encontrado para esta conta.');
  }
  return data.credits;
}

export async function consumeAiCreditsWeb(
  user: User | null,
  cost = AI_ACTION_CREDIT_COST
): Promise<{ ok: boolean; remaining: number }> {
  if (!Number.isInteger(cost) || cost !== AI_ACTION_CREDIT_COST) {
    throw new Error('Custo de análise inválido.');
  }

  if (!user) {
    const stored = localStorage.getItem('ea_guest_credits');
    const parsed = stored === null ? INITIAL_FREE_CREDITS : Number(stored);
    const current = Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : INITIAL_FREE_CREDITS;
    if (current < cost) return { ok: false, remaining: current };

    const remaining = current - cost;
    localStorage.setItem('ea_guest_credits', String(remaining));
    return { ok: true, remaining };
  }

  if (!supabase) throw new Error('Supabase não está configurado.');
  const { data, error } = await supabase.rpc('consume_ai_credits', { p_cost: cost });
  if (error) {
    if (error.message.includes('INSUFFICIENT_CREDITS')) {
      return { ok: false, remaining: 0 };
    }
    throw error;
  }
  if (typeof data !== 'number' || data < 0) {
    throw new Error('O servidor retornou um saldo de créditos inválido.');
  }
  return { ok: true, remaining: data };
}

export async function fetchCreditPackagesWeb(): Promise<CreditPackage[]> {
  if (!supabase) return DEFAULT_CREDIT_PACKAGES;
  const { data, error } = await supabase
    .from('credit_packages')
    .select('id, name, description, price, credits_amount, bonus_label')
    .eq('active', true)
    .order('price', { ascending: true });
  if (error) throw error;
  if (!data?.length) throw new Error('Nenhum pacote de créditos está disponível.');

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
  if (!supabase) throw new Error('Supabase não está configurado.');
  const { data, error } = await supabase
    .from('transactions')
    .select('id, package_id, status, amount, credits, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;

  return (data || []).map((row) => ({
    id: String(row.id),
    packageId: String(row.package_id),
    status: String(row.status),
    amount: Number(row.amount),
    credits: Number(row.credits),
    createdAt: row.created_at ? String(row.created_at) : null
  }));
}

export async function createPixPaymentWeb(packageId: string): Promise<PixPaymentState> {
  if (!supabase) throw new Error('Configure o Supabase para gerar pagamento PIX.');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) throw new Error('Entre na sua conta para comprar créditos via PIX.');

  const { data, error } = await supabase.functions.invoke('create-pix-payment', {
    body: { package_id: packageId }
  });
  if (error) throw new Error(`Não foi possível gerar o PIX: ${error.message}`);
  if (!data || data.error) {
    throw new Error(String(data?.error || 'Resposta inválida ao gerar o PIX.'));
  }

  const payment: PixPaymentState = {
    transactionId: String(data.transaction_id || ''),
    packageId: String(data.package_id || packageId),
    amount: Number(data.amount),
    credits: Number(data.credits),
    status: String(data.status || 'pending'),
    qrCode: String(data.qr_code || ''),
    qrCodeBase64: data.qr_code_base64 ? String(data.qr_code_base64) : null,
    ticketUrl: data.ticket_url ? String(data.ticket_url) : null,
    expiresAt: data.expires_at ? String(data.expires_at) : null
  };
  if (!payment.transactionId || !payment.qrCode || !Number.isFinite(payment.amount)) {
    throw new Error('O Mercado Pago não retornou os dados necessários para o PIX.');
  }
  return payment;
}

export async function checkPixStatusWeb(
  transactionId: string
): Promise<{ status: string; creditsBalance?: number }> {
  if (!supabase) throw new Error('Supabase não está configurado.');
  const { data, error } = await supabase.functions.invoke('check-pix-status', {
    body: { transaction_id: transactionId }
  });
  if (error) throw new Error(`Não foi possível consultar o PIX: ${error.message}`);
  if (!data || typeof data.status !== 'string') {
    throw new Error('Resposta inválida ao consultar o status do PIX.');
  }
  return {
    status: data.status,
    creditsBalance:
      typeof data.credits_balance === 'number' ? data.credits_balance : undefined
  };
}
