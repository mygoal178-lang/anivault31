import { supabase } from '../lib/supabase';
import type { ReviewRecord } from '../types';

export interface ReviewWithAuthor extends ReviewRecord {
  author?: {
    id: string;
    name: string;
    username?: string | null;
    display_name?: string | null;
    avatar?: string | null;
  } | null;
  liked_by_me?: boolean;
  comments_count?: number;
}

export interface ReviewCommentRow {
  id: string;
  review_id: string;
  user_id: string;
  parent_comment_id: string | null;
  comment_text: string;
  created_at: string;
  author?: {
    id: string;
    name: string;
    username?: string | null;
    display_name?: string | null;
    avatar?: string | null;
  } | null;
}

export async function fetchAnimeReviews(animeMalId: number, limit = 30): Promise<ReviewWithAuthor[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select(
      'id, user_id, anime_mal_id, rating, review_text, likes_count, created_at, updated_at, author:user_id(id, name, username, display_name, avatar)'
    )
    .eq('anime_mal_id', animeMalId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => ({
    ...r,
    author: r.author || null,
  })) as ReviewWithAuthor[];
}

export async function fetchUserReviewsDetailed(userId: string, limit = 30): Promise<ReviewWithAuthor[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select(
      'id, user_id, anime_mal_id, rating, review_text, likes_count, created_at, updated_at, author:user_id(id, name, username, display_name, avatar)'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => ({
    ...r,
    author: r.author || null,
  })) as ReviewWithAuthor[];
}

export async function getMyReview(userId: string, animeMalId: number): Promise<ReviewRecord | null> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('user_id', userId)
    .eq('anime_mal_id', animeMalId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ReviewRecord) || null;
}

export async function upsertReview(
  userId: string,
  animeMalId: number,
  rating: number,
  reviewText: string
): Promise<ReviewRecord> {
  if (rating < 1 || rating > 10) throw new Error('Rating must be between 1 and 10.');
  const text = reviewText.trim().slice(0, 4000);

  const { data, error } = await supabase
    .from('reviews')
    .upsert(
      {
        user_id: userId,
        anime_mal_id: animeMalId,
        rating,
        review_text: text || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,anime_mal_id' }
    )
    .select()
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data as ReviewRecord;
}

export async function deleteReview(userId: string, reviewId: string): Promise<void> {
  const { error } = await supabase.from('reviews').delete().eq('id', reviewId).eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function fetchLikedReviewIds(userId: string, reviewIds: string[]): Promise<Set<string>> {
  if (!userId || reviewIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from('review_likes')
    .select('review_id')
    .eq('user_id', userId)
    .in('review_id', reviewIds);
  if (error) return new Set();
  return new Set((data || []).map((r) => r.review_id as string));
}

export async function toggleReviewLike(
  userId: string,
  reviewId: string,
  currentlyLiked: boolean
): Promise<{ liked: boolean; likes_count: number }> {
  if (currentlyLiked) {
    const { error } = await supabase
      .from('review_likes')
      .delete()
      .eq('user_id', userId)
      .eq('review_id', reviewId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('review_likes').insert({
      user_id: userId,
      review_id: reviewId,
    });
    if (error && error.code !== '23505') throw new Error(error.message);
  }

  // Recount likes (client-side safe; avoids needing a trigger)
  const { count, error: countErr } = await supabase
    .from('review_likes')
    .select('id', { count: 'exact', head: true })
    .eq('review_id', reviewId);
  if (countErr) throw new Error(countErr.message);

  const likes_count = count ?? 0;
  await supabase.from('reviews').update({ likes_count }).eq('id', reviewId);

  return { liked: !currentlyLiked, likes_count };
}

export async function fetchReviewComments(reviewId: string): Promise<ReviewCommentRow[]> {
  const { data, error } = await supabase
    .from('review_comments')
    .select(
      'id, review_id, user_id, parent_comment_id, comment_text, created_at, author:user_id(id, name, username, display_name, avatar)'
    )
    .eq('review_id', reviewId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data || []).map((c: any) => ({
    ...c,
    author: c.author || null,
  })) as ReviewCommentRow[];
}

export async function postReviewComment(
  userId: string,
  reviewId: string,
  commentText: string,
  parentCommentId?: string | null
): Promise<ReviewCommentRow> {
  const text = commentText.trim().slice(0, 2000);
  if (!text) throw new Error('Comment cannot be empty.');

  const { data, error } = await supabase
    .from('review_comments')
    .insert({
      user_id: userId,
      review_id: reviewId,
      parent_comment_id: parentCommentId || null,
      comment_text: text,
    })
    .select(
      'id, review_id, user_id, parent_comment_id, comment_text, created_at, author:user_id(id, name, username, display_name, avatar)'
    )
    .maybeSingle();

  if (error) throw new Error(error.message);
  return {
    ...(data as any),
    author: (data as any)?.author || null,
  } as ReviewCommentRow;
}

export async function deleteReviewComment(userId: string, commentId: string): Promise<void> {
  const { error } = await supabase
    .from('review_comments')
    .delete()
    .eq('id', commentId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}
