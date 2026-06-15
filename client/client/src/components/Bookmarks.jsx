import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiBookmark, FiClock, FiEye, FiFolder, FiHeart, FiImage, FiMessageCircle, FiTrash2 } from 'react-icons/fi';
import { BsBookmarkHeartFill, BsBookmarkX } from 'react-icons/bs';
import SocialSidebarLayout from './SocialSidebarLayout';
import './Bookmarks.css';

const API_BASE_URL = 'http://151.247.196.66:5001';

const Bookmarks = ({ currentUser }) => {
  const navigate = useNavigate();
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  useEffect(() => {
    if (currentUser?.user_id) {
      loadBookmarks();
    } else {
      setBookmarks([]);
      setLoading(false);
    }
  }, [currentUser?.user_id]);

  const loadBookmarks = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await fetch(`${API_BASE_URL}/api/bookmarks?user_id=${currentUser.user_id}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Ошибка загрузки закладок');
      }

      const data = await response.json();
      const normalized = (Array.isArray(data) ? data : []).map((item) => {
        const bookmarkType = item.bookmark_type || 'post';
        const isVideo = bookmarkType === 'video';
        const isPhoto = bookmarkType === 'photo';

        return {
          ...item,
          bookmark_type: bookmarkType,
          post_category: item.post_category || (isPhoto ? 'Фотографии' : isVideo ? 'Видео' : 'Без категории'),
          post_title: item.post_title || (isPhoto ? 'Фотография' : isVideo ? 'Видео' : 'Пост'),
          post_content: item.post_content || '',
          image_url: item.image_url || item.thumbnail_url || '',
          entity_id: item.entity_id || item.post_id,
          owner_user_id: item.owner_user_id || null
        };
      });

      setBookmarks(normalized);
    } catch (loadError) {
      console.error('Ошибка загрузки закладок:', loadError);
      setError(loadError.message || 'Не удалось загрузить закладки');
      setBookmarks([]);
    } finally {
      setLoading(false);
    }
  };

  const removeBookmark = async (bookmarkId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/bookmarks/${bookmarkId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ user_id: currentUser.user_id })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Ошибка удаления закладки');
      }

      setBookmarks((prev) => prev.filter((bookmark) => bookmark.bookmark_id !== bookmarkId));
    } catch (removeError) {
      console.error('Ошибка удаления закладки:', removeError);
      setError(removeError.message || 'Не удалось удалить закладку');
    }
  };

  const removeAllBookmarks = async () => {
    if (!window.confirm('Удалить все закладки?')) {
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookmarks`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ user_id: currentUser.user_id })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Ошибка очистки закладок');
      }

      setBookmarks([]);
      setSelectedCategory('all');
    } catch (clearError) {
      console.error('Ошибка очистки закладок:', clearError);
      setError(clearError.message || 'Не удалось очистить закладки');
    }
  };

  const openBookmark = (bookmark) => {
    if (bookmark.bookmark_type === 'photo') {
      navigate(`/gallery/${bookmark.owner_user_id || currentUser.user_id}?photo=${bookmark.entity_id}`);
      return;
    }

    if (bookmark.bookmark_type === 'video') {
      navigate('/');
      return;
    }

    navigate('/feed', { state: { focusPostId: bookmark.entity_id || bookmark.post_id } });
  };

  const formatDate = (dateString) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now - date;
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffHours < 24) {
        return `${diffHours} ч назад`;
      }
      if (diffDays < 7) {
        return `${diffDays} д назад`;
      }

      return date.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (formatError) {
      return 'Недавно';
    }
  };

  const categories = ['all', ...new Set(bookmarks.map((bookmark) => bookmark.post_category || 'Без категории'))];
  const filteredBookmarks = selectedCategory === 'all'
    ? bookmarks
    : bookmarks.filter((bookmark) => (bookmark.post_category || 'Без категории') === selectedCategory);

  return (
    <SocialSidebarLayout currentUser={currentUser} activeItem="bookmarks">
    <div className="vk-bookmarks-container">
      <div className="vk-bookmarks-header">
        <div className="vk-header-main">
          <div className="vk-header-title">
            <BsBookmarkHeartFill className="vk-header-icon" />
            <div className="vk-title-content">
              <h1>Закладки</h1>
              <p className="vk-header-subtitle">Посты, видео и фотографии</p>
            </div>
          </div>

          <div className="vk-header-stats">
            <div className="vk-stat-item">
              <span className="vk-stat-number">{bookmarks.length}</span>
              <span className="vk-stat-label">Всего закладок</span>
            </div>
            <div className="vk-stat-item">
              <span className="vk-stat-number">{Math.max(categories.length - 1, 0)}</span>
              <span className="vk-stat-label">Категорий</span>
            </div>
          </div>
        </div>

        <div className="vk-bookmarks-categories">
          <div className="vk-categories-scroll">
            {categories.map((category) => (
              <button
                key={category}
                className={`vk-category-btn ${selectedCategory === category ? 'active' : ''}`}
                onClick={() => setSelectedCategory(category)}
              >
                {category === 'all' ? 'Все' : category}
                {category !== 'all' && (
                  <span className="vk-category-count">
                    {bookmarks.filter((bookmark) => (bookmark.post_category || 'Без категории') === category).length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="vk-bookmarks-content">
        {loading ? (
          <div className="vk-bookmarks-loading">
            <div className="vk-loading-spinner"></div>
            <p>Загружаем ваши закладки...</p>
          </div>
        ) : error ? (
          <div className="vk-bookmarks-error">
            <BsBookmarkX className="vk-error-icon" />
            <h3>Ошибка загрузки</h3>
            <p>{error}</p>
            <button className="vk-retry-btn" onClick={loadBookmarks}>
              Попробовать снова
            </button>
          </div>
        ) : filteredBookmarks.length === 0 ? (
          <div className="vk-bookmarks-empty">
            <div className="vk-empty-icon">
              <FiBookmark />
            </div>
            <h3>Закладок пока нет</h3>
            <p>Сохраняйте посты, видео и фото, нажимая на значок закладки</p>
            <button className="vk-explore-btn" onClick={() => navigate('/feed')}>
              Перейти к новостям
            </button>
          </div>
        ) : (
          <>
            <div className="vk-bookmarks-grid">
              {filteredBookmarks.map((bookmark) => (
                <BookmarkCard
                  key={bookmark.bookmark_id}
                  bookmark={bookmark}
                  onRemove={removeBookmark}
                  onOpen={openBookmark}
                  formatDate={formatDate}
                />
              ))}
            </div>

            <div className="vk-bookmarks-actions">
              <button
                className="vk-clear-all-btn"
                onClick={removeAllBookmarks}
                disabled={bookmarks.length === 0}
              >
                <FiTrash2 className="vk-action-icon" />
                Очистить все закладки
              </button>

              <div className="vk-summary">
                <span className="vk-summary-text">
                  Показано: <strong>{filteredBookmarks.length}</strong> из <strong>{bookmarks.length}</strong> закладок
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
    </SocialSidebarLayout>
  );
};

const BookmarkCard = ({ bookmark, onRemove, onOpen, formatDate }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleRemove = (event) => {
    event.stopPropagation();
    if (showConfirm) {
      onRemove(bookmark.bookmark_id);
      setShowConfirm(false);
      return;
    }

    setShowConfirm(true);
    setTimeout(() => setShowConfirm(false), 3000);
  };

  const toggleExpand = (event) => {
    event.stopPropagation();
    setIsExpanded((prev) => !prev);
  };

  const content = bookmark.post_content || '';
  const renderedContent = !isExpanded && content.length > 150 ? `${content.substring(0, 150)}...` : content;
  const openButtonText = bookmark.bookmark_type === 'photo'
    ? 'Открыть фото'
    : bookmark.bookmark_type === 'video'
      ? 'Открыть видео'
      : 'Открыть пост';
  const previewUrl = bookmark.image_url
    ? (String(bookmark.image_url).startsWith('http') ? bookmark.image_url : `${API_BASE_URL}${bookmark.image_url}`)
    : '';

  return (
    <div className="vk-bookmark-card" onClick={() => onOpen(bookmark)}>
      <div className="vk-bookmark-header">
        <div className="vk-bookmark-category">
          <FiFolder className="vk-category-icon" />
          <span className="vk-category-text">{bookmark.post_category || 'Без категории'}</span>
        </div>

        <div className="vk-bookmark-actions">
          <button
            className={`vk-remove-btn ${showConfirm ? 'confirm' : ''}`}
            onClick={handleRemove}
            title={showConfirm ? 'Нажмите ещё раз для удаления' : 'Удалить закладку'}
          >
            {showConfirm ? <span className="vk-confirm-text">Подтвердить</span> : <FiTrash2 className="vk-remove-icon" />}
          </button>
        </div>
      </div>

      <div className="vk-bookmark-body">
        {previewUrl && (
          <div className={`vk-bookmark-preview ${bookmark.bookmark_type}`}>
            <img src={previewUrl} alt={bookmark.post_title || 'Закладка'} />
            <span className="vk-bookmark-preview-type">
              {bookmark.bookmark_type === 'photo' ? <FiImage /> : <FiBookmark />}
              {bookmark.bookmark_type === 'photo' ? 'Фото' : 'Пост'}
            </span>
          </div>
        )}

        <h3 className="vk-bookmark-title">{bookmark.post_title || 'Без названия'}</h3>

        {(renderedContent || content.length > 150) && (
          <p className="vk-bookmark-content">
            {renderedContent}
            {content.length > 150 && (
              <button type="button" className="vk-expand-btn" onClick={toggleExpand}>
                {isExpanded ? 'Скрыть' : 'Показать больше'}
              </button>
            )}
          </p>
        )}

        {!previewUrl && bookmark.bookmark_type === 'photo' && (
          <div className="vk-bookmark-preview vk-bookmark-preview-empty">
            <FiImage />
            <span>Фото без превью</span>
          </div>
        )}

        {bookmark.bookmark_type !== 'photo' && !content && !previewUrl && (
          <p className="vk-bookmark-content muted">Нет текста для предпросмотра</p>
        )}

        <div className="vk-bookmark-author">
          <div className="vk-author-avatar">
            {bookmark.post_author_avatar ? (
              <img src={`${API_BASE_URL}${bookmark.post_author_avatar}`} alt={bookmark.post_author_name} />
            ) : (
              <div className="vk-avatar-fallback">
                {bookmark.post_author_name?.charAt(0)?.toUpperCase() || 'A'}
              </div>
            )}
          </div>
          <div className="vk-author-info">
            <span className="vk-author-name">{bookmark.post_author_name || 'Аноним'}</span>
            <span className="vk-post-date">
              <FiClock className="vk-date-icon" />
              {formatDate(bookmark.bookmarked_at || bookmark.created_at)}
            </span>
          </div>
        </div>

        <div className="vk-bookmark-stats">
          <div className="vk-stat">
            <FiEye className="vk-stat-icon" />
            <span className="vk-stat-value">{bookmark.post_views || 0}</span>
          </div>
          <div className="vk-stat">
            <FiHeart className="vk-stat-icon" />
            <span className="vk-stat-value">{bookmark.post_likes || 0}</span>
          </div>
          <div className="vk-stat">
            <FiMessageCircle className="vk-stat-icon" />
            <span className="vk-stat-value">{bookmark.post_comments || 0}</span>
          </div>
        </div>
      </div>

      <div className="vk-bookmark-footer">
        <button
          type="button"
          className="vk-open-post-btn"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(bookmark);
          }}
        >
          {openButtonText}
        </button>
      </div>
    </div>
  );
};

export default Bookmarks;
