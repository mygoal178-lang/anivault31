import React, { useCallback, useEffect, useState } from 'react';
import {
  Star,
  MessageSquare,
  Heart,
  Send,
  Trash2,
  Loader2,
  ChevronDown,
  ChevronUp,
  Reply,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSafeAvatar, DEFAULT_FALLBACK_AVATAR } from '../../lib/avatars';
import {
  fetchAnimeReviews,
  fetchUserReviewsDetailed,
  getMyReview,
  upsertReview,
  deleteReview,
  fetchLikedReviewIds,
  toggleReviewLike,
  fetchReviewComments,
  postReviewComment,
  deleteReviewComment,
  type ReviewWithAuthor,
  type ReviewCommentRow,
} from '../../services/reviewService';
import { resolveAnimeMeta } from '../../lib/animeMeta';
import { animePath } from '../../lib/seo';

interface AnimeReviewsSectionProps {
  /** When set, shows reviews for this anime and allows writing */
  animeMalId?: number;
  /** When set (profile), shows that user's reviews */
  userId?: string;
  navigate?: (route: string) => void;
  showWriteForm?: boolean;
}

export function AnimeReviewsSection({
  animeMalId,
  userId,
  navigate,
  showWriteForm = true,
}: AnimeReviewsSectionProps) {
  const { user, showToast } = useAuth();
  const [reviews, setReviews] = useState<ReviewWithAuthor[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(8);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [myReviewId, setMyReviewId] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [comments, setComments] = useState<Record<string, ReviewCommentRow[]>>({});
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<Record<string, string | null>>({});
  const [commentBusy, setCommentBusy] = useState<string | null>(null);
  const [animeTitles, setAnimeTitles] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let list: ReviewWithAuthor[] = [];
      if (animeMalId) {
        list = await fetchAnimeReviews(animeMalId);
        if (user) {
          const mine = await getMyReview(user.id, animeMalId);
          if (mine) {
            setMyReviewId(mine.id);
            setRating(mine.rating);
            setText(mine.review_text || '');
          } else {
            setMyReviewId(null);
            setRating(8);
            setText('');
          }
        }
      } else if (userId) {
        list = await fetchUserReviewsDetailed(userId);
        // resolve titles for profile view
        const titles: Record<number, string> = {};
        await Promise.all(
          list.map(async (r) => {
            try {
              const m = await resolveAnimeMeta(r.anime_mal_id);
              titles[r.anime_mal_id] = m.title;
            } catch {
              titles[r.anime_mal_id] = `Anime #${r.anime_mal_id}`;
            }
          })
        );
        setAnimeTitles(titles);
      }
      setReviews(list);

      if (user && list.length) {
        const ids = list.map((r) => r.id);
        setLiked(await fetchLikedReviewIds(user.id, ids));
      } else {
        setLiked(new Set());
      }
    } catch (e: any) {
      console.error(e);
      showToast?.(e.message || 'Failed to load reviews', 'error');
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [animeMalId, userId, user]);

  useEffect(() => {
    load();
  }, [load]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !animeMalId) {
      showToast('Sign in to write a review.', 'error');
      return;
    }
    setSaving(true);
    try {
      await upsertReview(user.id, animeMalId, rating, text);
      showToast(myReviewId ? 'Review updated!' : 'Review published!');
      await load();
    } catch (err: any) {
      showToast(err.message || 'Failed to save review', 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeMyReview = async () => {
    if (!user || !myReviewId) return;
    setSaving(true);
    try {
      await deleteReview(user.id, myReviewId);
      setMyReviewId(null);
      setText('');
      setRating(8);
      showToast('Review deleted', 'info');
      await load();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete', 'error');
    } finally {
      setSaving(false);
    }
  };

  const onLike = async (review: ReviewWithAuthor) => {
    if (!user) {
      showToast('Sign in to like reviews.', 'error');
      return;
    }
    const was = liked.has(review.id);
    try {
      const res = await toggleReviewLike(user.id, review.id, was);
      setLiked((prev) => {
        const n = new Set(prev);
        if (res.liked) n.add(review.id);
        else n.delete(review.id);
        return n;
      });
      setReviews((prev) =>
        prev.map((r) => (r.id === review.id ? { ...r, likes_count: res.likes_count } : r))
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to like', 'error');
    }
  };

  const toggleComments = async (reviewId: string) => {
    const opening = !openComments[reviewId];
    setOpenComments((p) => ({ ...p, [reviewId]: opening }));
    if (opening && !comments[reviewId]) {
      try {
        const rows = await fetchReviewComments(reviewId);
        setComments((p) => ({ ...p, [reviewId]: rows }));
      } catch (err: any) {
        showToast(err.message || 'Failed to load comments', 'error');
      }
    }
  };

  const submitComment = async (reviewId: string) => {
    if (!user) {
      showToast('Sign in to comment.', 'error');
      return;
    }
    const draft = (commentDraft[reviewId] || '').trim();
    if (!draft) return;
    setCommentBusy(reviewId);
    try {
      const row = await postReviewComment(user.id, reviewId, draft, replyTo[reviewId] || null);
      setComments((p) => ({ ...p, [reviewId]: [...(p[reviewId] || []), row] }));
      setCommentDraft((p) => ({ ...p, [reviewId]: '' }));
      setReplyTo((p) => ({ ...p, [reviewId]: null }));
      showToast('Comment posted');
    } catch (err: any) {
      showToast(err.message || 'Failed to comment', 'error');
    } finally {
      setCommentBusy(null);
    }
  };

  const removeComment = async (reviewId: string, commentId: string) => {
    if (!user) return;
    try {
      await deleteReviewComment(user.id, commentId);
      setComments((p) => ({
        ...p,
        [reviewId]: (p[reviewId] || []).filter((c) => c.id !== commentId && c.parent_comment_id !== commentId),
      }));
      showToast('Comment removed', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete comment', 'error');
    }
  };

  return (
    <section className="rounded-3xl border border-white/5 bg-[#0a0a10] p-4 sm:p-6 space-y-5">
      <div className="flex items-center gap-2 border-b border-white/5 pb-3">
        <MessageSquare className="h-5 w-5 text-rose-400" />
        <h2 className="text-lg font-black italic uppercase tracking-tight text-white">
          {animeMalId ? 'Reviews' : 'User Reviews'}
        </h2>
        <span className="rounded-full bg-rose-950/60 border border-rose-600/30 px-2 py-0.5 text-[10px] font-bold text-rose-300">
          {reviews.length}
        </span>
      </div>

      {showWriteForm && animeMalId && (
        <form onSubmit={submitReview} className="rounded-2xl border border-white/5 bg-black/30 p-4 space-y-3">
          <p className="text-xs font-bold text-white">
            {myReviewId ? 'Edit your review' : 'Write a review'}
          </p>
          {!user ? (
            <p className="text-xs text-slate-400">Sign in to rate and review this anime.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Rating</span>
                <div className="flex gap-1">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className={`h-8 w-8 rounded-lg text-xs font-black transition-all ${
                        rating >= n
                          ? 'bg-amber-500 text-black'
                          : 'bg-white/5 text-slate-500 hover:bg-white/10'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400" /> {rating}/10
                </span>
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, 4000))}
                rows={3}
                placeholder="Share your thoughts (optional)…"
                className="w-full rounded-xl border border-white/10 bg-[#08080c] p-3 text-xs text-white placeholder-slate-500 focus:border-rose-600 focus:outline-none resize-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {myReviewId ? 'Update review' : 'Publish review'}
                </button>
                {myReviewId && (
                  <button
                    type="button"
                    onClick={removeMyReview}
                    disabled={saving}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </>
          )}
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-7 w-7 animate-spin text-rose-500" />
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-8 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-slate-600 mb-2" />
          <p className="text-xs font-bold text-slate-300 uppercase">No reviews yet</p>
          <p className="text-[11px] text-slate-500 mt-1">Be the first to rate this anime.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => {
            const authorName = r.author?.display_name || r.author?.name || 'User';
            const isMine = user?.id === r.user_id;
            const isOpen = openComments[r.id];
            const thread = comments[r.id] || [];
            const topLevel = thread.filter((c) => !c.parent_comment_id);
            const repliesOf = (parentId: string) => thread.filter((c) => c.parent_comment_id === parentId);

            return (
              <article
                key={r.id}
                className="rounded-2xl border border-white/5 bg-black/40 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getSafeAvatar(r.author?.avatar, r.user_id)}
                      alt=""
                      className="h-9 w-9 rounded-full border border-rose-500/40 object-cover"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_FALLBACK_AVATAR;
                      }}
                    />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          navigate?.(
                            r.author?.username
                              ? `/profile/${r.author.username}`
                              : `/profile/${r.user_id}`
                          )
                        }
                        className="text-xs font-bold text-white hover:text-rose-300 truncate block"
                      >
                        {authorName}
                        {isMine && (
                          <span className="ml-1 text-[10px] text-rose-400 font-bold">(you)</span>
                        )}
                      </button>
                      <p className="text-[10px] text-slate-500">
                        {new Date(r.created_at).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-950/40 px-2.5 py-1 text-xs font-black text-amber-300 shrink-0">
                    <Star className="h-3 w-3 fill-amber-400" /> {r.rating}/10
                  </span>
                </div>

                {!animeMalId && navigate && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(animePath(r.anime_mal_id, animeTitles[r.anime_mal_id]))
                    }
                    className="text-[11px] font-bold text-rose-400 hover:text-rose-300"
                  >
                    {animeTitles[r.anime_mal_id] || `Anime #${r.anime_mal_id}`}
                  </button>
                )}

                {r.review_text && (
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{r.review_text}</p>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onLike(r)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all ${
                      liked.has(r.id)
                        ? 'border-rose-500/40 bg-rose-600/20 text-rose-300'
                        : 'border-white/5 bg-white/5 text-slate-400 hover:text-rose-300'
                    }`}
                  >
                    <Heart className={`h-3 w-3 ${liked.has(r.id) ? 'fill-rose-400' : ''}`} />
                    {r.likes_count || 0}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleComments(r.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/5 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-400 hover:text-white"
                  >
                    <MessageSquare className="h-3 w-3" />
                    Comments
                    {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-white/5 pt-3 space-y-3">
                    {topLevel.map((c) => (
                      <div key={c.id} className="space-y-2">
                        <CommentBubble
                          comment={c}
                          isOwner={user?.id === c.user_id}
                          onReply={() => setReplyTo((p) => ({ ...p, [r.id]: c.id }))}
                          onDelete={() => removeComment(r.id, c.id)}
                          navigate={navigate}
                        />
                        {repliesOf(c.id).map((rep) => (
                          <div key={rep.id} className="ml-6">
                            <CommentBubble
                              comment={rep}
                              isOwner={user?.id === rep.user_id}
                              onReply={() => setReplyTo((p) => ({ ...p, [r.id]: c.id }))}
                              onDelete={() => removeComment(r.id, rep.id)}
                              navigate={navigate}
                              isReply
                            />
                          </div>
                        ))}
                      </div>
                    ))}

                    {user ? (
                      <div className="space-y-1.5">
                        {replyTo[r.id] && (
                          <p className="text-[10px] text-rose-400 font-bold flex items-center gap-1">
                            <Reply className="h-3 w-3" /> Replying…
                            <button
                              type="button"
                              className="underline ml-1"
                              onClick={() => setReplyTo((p) => ({ ...p, [r.id]: null }))}
                            >
                              cancel
                            </button>
                          </p>
                        )}
                        <div className="flex gap-2">
                          <input
                            value={commentDraft[r.id] || ''}
                            onChange={(e) =>
                              setCommentDraft((p) => ({
                                ...p,
                                [r.id]: e.target.value.slice(0, 2000),
                              }))
                            }
                            placeholder="Write a comment…"
                            className="flex-1 rounded-xl border border-white/10 bg-[#08080c] px-3 py-2 text-xs text-white focus:border-rose-600 focus:outline-none"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                submitComment(r.id);
                              }
                            }}
                          />
                          <button
                            type="button"
                            disabled={commentBusy === r.id}
                            onClick={() => submitComment(r.id)}
                            className="rounded-xl bg-rose-600 px-3 py-2 text-white disabled:opacity-50"
                          >
                            {commentBusy === r.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">Sign in to comment.</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function CommentBubble({
  comment,
  isOwner,
  onReply,
  onDelete,
  navigate,
  isReply,
}: {
  comment: ReviewCommentRow;
  isOwner: boolean;
  onReply: () => void;
  onDelete: () => void;
  navigate?: (route: string) => void;
  isReply?: boolean;
}) {
  const name = comment.author?.display_name || comment.author?.name || 'User';
  return (
    <div className={`rounded-xl border border-white/5 bg-[#08080c] p-2.5 ${isReply ? 'border-l-2 border-l-rose-600/40' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={getSafeAvatar(comment.author?.avatar, comment.user_id)}
            alt=""
            className="h-6 w-6 rounded-full object-cover"
            onError={(e) => {
              e.currentTarget.src = DEFAULT_FALLBACK_AVATAR;
            }}
          />
          <button
            type="button"
            onClick={() =>
              navigate?.(
                comment.author?.username
                  ? `/profile/${comment.author.username}`
                  : `/profile/${comment.user_id}`
              )
            }
            className="text-[11px] font-bold text-white truncate hover:text-rose-300"
          >
            {name}
          </button>
          <span className="text-[9px] text-slate-500">
            {new Date(comment.created_at).toLocaleDateString()}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={onReply} className="p-1 text-slate-500 hover:text-rose-300" title="Reply">
            <Reply className="h-3 w-3" />
          </button>
          {isOwner && (
            <button type="button" onClick={onDelete} className="p-1 text-slate-500 hover:text-rose-400" title="Delete">
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      <p className="mt-1 text-xs text-slate-300 pl-8 whitespace-pre-wrap">{comment.comment_text}</p>
    </div>
  );
}
