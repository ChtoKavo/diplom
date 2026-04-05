import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  FiImage, FiHeart, FiMessageCircle, FiShare2, FiSend,
  FiBookmark, FiMoreVertical, FiX, FiUser, FiCalendar,
  FiDownload, FiEye, FiThumbsUp, FiGrid, FiUsers, FiTrash2
} from 'react-icons/fi';
import { BsImages, BsHeartFill, BsBookmarkFill } from 'react-icons/bs';
import { MdPhotoLibrary, MdClose, MdPerson } from 'react-icons/md';
import SocialSidebarLayout from './SocialSidebarLayout';
import './Gallery.css';

const API_BASE_URL = 'http://151.247.196.66:5001';

const Gallery = ({ currentUser, isMobile }) => {
  const navigate = useNavigate();
  const { userId } = useParams();
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [newComment, setNewComment] = useState('');
  const [profileUser, setProfileUser] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [activeTab, setActiveTab] = useState('photos'); // photos, tags, albums
  const [taggedPhotos, setTaggedPhotos] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [albumsLoading, setAlbumsLoading] = useState(false);
  const [albumsError, setAlbumsError] = useState('');
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [newAlbumDescription, setNewAlbumDescription] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [selectedUploadAlbumId, setSelectedUploadAlbumId] = useState('');
  const fileInputRef = useRef(null);
  const viewedPhotosRef = useRef(new Set());

  const isGlobalGallery = !userId;
  const targetUserId = userId || currentUser?.user_id;
  const isOwnProfile = Boolean(userId) && String(targetUserId) === String(currentUser?.user_id);

  useEffect(() => {
    if (isGlobalGallery) {
      loadGlobalGallery();
      return;
    }

    if (targetUserId) {
      loadProfileUser();
      loadGallery();
      loadAlbums();
    }
  }, [isGlobalGallery, targetUserId, currentUser]);

  useEffect(() => {
    if (isGlobalGallery) {
      setActiveTab('photos');
    }
  }, [isGlobalGallery]);

  useEffect(() => {
    if (albums.length > 0 && !selectedUploadAlbumId) {
      setSelectedUploadAlbumId(String(albums[0].album_id));
    }
  }, [albums, selectedUploadAlbumId]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && selectedImage) closeImageModal();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [selectedImage]);

  useEffect(() => {
    document.body.style.overflow = selectedImage ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedImage]);

  const loadProfileUser = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/users/${targetUserId}/profile`);
      if (response.ok) {
        const userData = await response.json();
        setProfileUser(userData);
      } else {
        // Если нет профиля — минимальный объект
        setProfileUser({ user_id: targetUserId, name: 'Пользователь' });
      }
    } catch (error) {
      console.error('Ошибка загрузки профиля:', error);
      setProfileUser({ user_id: targetUserId, name: 'Пользователь' });
    }
  };

  const loadGallery = async () => {
    try {
      setLoading(true);
      setError('');
      const viewerId = currentUser?.user_id || 0;
      const response = await fetch(
        `${API_BASE_URL}/api/gallery/full/${targetUserId}?limit=100&viewerId=${viewerId}`
      );
      if (!response.ok) throw new Error('Ошибка загрузки галереи');
      const data = await response.json();
      // Добавляем пустой массив comments к каждому фото
      setImages((data.photos || []).map(p => ({
        ...p,
        comments: [],
        is_bookmarked: Boolean(p.is_bookmarked)
      })));
    } catch (error) {
      console.error('Ошибка загрузки галереи:', error);
      setError('Не удалось загрузить фотографии');
      setImages([]);
    } finally {
      setLoading(false);
    }
  };

  const loadGlobalGallery = async () => {
    try {
      setLoading(true);
      setError('');
      const viewerId = currentUser?.user_id || 0;
      const response = await fetch(
        `${API_BASE_URL}/api/gallery/feed?limit=300&viewerId=${viewerId}`
      );
      if (!response.ok) throw new Error('Ошибка загрузки общей галереи');
      const data = await response.json();
      setImages((data.photos || []).map(p => ({
        ...p,
        comments: [],
        is_bookmarked: Boolean(p.is_bookmarked)
      })));
    } catch (error) {
      console.error('Ошибка загрузки общей галереи:', error);
      setError('Не удалось загрузить общую галерею');
      setImages([]);
    } finally {
      setLoading(false);
    }
  };

  const loadAlbums = async () => {
    try {
      setAlbumsLoading(true);
      setAlbumsError('');
      const viewerId = currentUser?.user_id || 0;
      const response = await fetch(
        `${API_BASE_URL}/api/users/${targetUserId}/albums?viewerId=${viewerId}`
      );
      if (!response.ok) throw new Error('Ошибка загрузки альбомов');
      const data = await response.json();
      setAlbums(data.albums || []);
    } catch (error) {
      console.error('Ошибка загрузки альбомов:', error);
      setAlbumsError('Не удалось загрузить альбомы');
      setAlbums([]);
    } finally {
      setAlbumsLoading(false);
    }
  };

  const handleCreateAlbum = async () => {
    if (!isOwnProfile || !currentUser) return;
    const title = newAlbumTitle.trim();
    if (!title) {
      setAlbumsError('Введите название альбома');
      return;
    }

    try {
      setCreatingAlbum(true);
      setAlbumsError('');
      const res = await fetch(`${API_BASE_URL}/api/albums`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.user_id,
          title,
          description: newAlbumDescription.trim()
        })
      });

      if (!res.ok) throw new Error('Ошибка создания альбома');

      const createdAlbum = await res.json();
      setAlbums(prev => [createdAlbum, ...prev]);
      setSelectedUploadAlbumId(String(createdAlbum.album_id));
      setNewAlbumTitle('');
      setNewAlbumDescription('');
    } catch (error) {
      console.error('Ошибка создания альбома:', error);
      setAlbumsError('Не удалось создать альбом');
    } finally {
      setCreatingAlbum(false);
    }
  };

  const handleDeleteAlbum = async (albumId) => {
    if (!isOwnProfile || !currentUser) return;
    if (!window.confirm('Удалить альбом?')) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/albums/${albumId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.user_id })
      });
      if (!res.ok) throw new Error('Ошибка удаления альбома');
      setAlbums(prev => prev.filter(album => album.album_id !== albumId));
    } catch (error) {
      console.error('Ошибка удаления альбома:', error);
      setAlbumsError('Не удалось удалить альбом');
    }
  };

  const handleImageClick = async (image) => {
    // Подгружаем полные данные фото с комментариями
    try {
      const viewerId = currentUser?.user_id || 0;
      const res = await fetch(`${API_BASE_URL}/api/gallery/${image.gallery_id}?viewerId=${viewerId}`);
      if (res.ok) {
        const full = await res.json();
        setSelectedImage({ ...image, ...full, is_bookmarked: Boolean(full.is_bookmarked) });
      } else {
        setSelectedImage({ ...image, comments: [] });
      }
    } catch {
      setSelectedImage({ ...image, comments: [] });
    }

    trackPhotoView(image.gallery_id);
  };

  const trackPhotoView = async (photoId) => {
    if (!currentUser?.user_id || !photoId) return;
    if (viewedPhotosRef.current.has(photoId)) return;

    viewedPhotosRef.current.add(photoId);

    try {
      const res = await fetch(`${API_BASE_URL}/api/gallery/${photoId}/view`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.user_id })
      });

      if (!res.ok) {
        throw new Error('Ошибка фиксации просмотра фото');
      }

      const payload = await res.json();
      const nextViews = Number(payload.views_count);
      if (!Number.isFinite(nextViews)) return;

      setImages(prev => prev.map(img => (
        img.gallery_id === photoId
          ? { ...img, views_count: nextViews }
          : img
      )));

      setSelectedImage(prev => (
        prev?.gallery_id === photoId
          ? { ...prev, views_count: nextViews }
          : prev
      ));
    } catch (error) {
      console.error('Ошибка обновления просмотров фото:', error);
      viewedPhotosRef.current.delete(photoId);
    }
  };

  const closeImageModal = () => {
    setSelectedImage(null);
  };

  const handleLike = async (imageId, currentLiked) => {
    if (!currentUser) return;
    // Оптимистичное обновление
    const update = (img) => img.gallery_id === imageId
      ? { ...img, is_liked: !currentLiked, likes_count: currentLiked ? img.likes_count - 1 : img.likes_count + 1 }
      : img;
    setImages(prev => prev.map(update));
    if (selectedImage?.gallery_id === imageId) setSelectedImage(prev => update(prev));

    try {
      await fetch(`${API_BASE_URL}/api/gallery/${imageId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.user_id })
      });
    } catch (error) {
      // Откат при ошибке
      setImages(prev => prev.map(img => img.gallery_id === imageId
        ? { ...img, is_liked: currentLiked, likes_count: currentLiked ? img.likes_count + 1 : img.likes_count - 1 }
        : img
      ));
    }
  };

  const handleDeletePhoto = async (imageId) => {
    if (!isOwnProfile || !currentUser) return;
    if (!window.confirm('Удалить фотографию?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/gallery/${imageId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.user_id })
      });
      if (res.ok) {
        setImages(prev => prev.filter(img => img.gallery_id !== imageId));
        if (selectedImage?.gallery_id === imageId) closeImageModal();
      }
    } catch (error) {
      console.error('Ошибка удаления:', error);
    }
  };

  const handleBookmark = async (imageId, currentBookmarked) => {
    if (!currentUser?.user_id) return;

    const update = (img) => img.gallery_id === imageId
      ? { ...img, is_bookmarked: !currentBookmarked } : img;

    setImages(prev => prev.map(update));
    if (selectedImage?.gallery_id === imageId) {
      setSelectedImage(prev => update(prev));
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUser.user_id,
          gallery_id: imageId
        })
      });

      if (!res.ok) {
        throw new Error('Ошибка обновления закладки');
      }

      const payload = await res.json();
      const nextBookmarked = Boolean(payload.is_bookmarked);

      setImages(prev => prev.map(img => (
        img.gallery_id === imageId
          ? { ...img, is_bookmarked: nextBookmarked }
          : img
      )));

      if (selectedImage?.gallery_id === imageId) {
        setSelectedImage(prev => ({ ...prev, is_bookmarked: nextBookmarked }));
      }
    } catch (bookmarkError) {
      setImages(prev => prev.map(img => (
        img.gallery_id === imageId
          ? { ...img, is_bookmarked: currentBookmarked }
          : img
      )));

      if (selectedImage?.gallery_id === imageId) {
        setSelectedImage(prev => ({ ...prev, is_bookmarked: currentBookmarked }));
      }
    }
  };

  const handleShare = async (image) => {
    const url = `${window.location.origin}/gallery/${image.user_id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: image.description || 'Фото', url });
      } catch {}
    } else {
      await navigator.clipboard.writeText(url).catch(() => {});
    }
  };

  const handleUploadClick = (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!isOwnProfile) return;
    fileInputRef.current?.click();
  };

  const handleFileUpload = async (e) => {
    if (!isOwnProfile || !currentUser) return;
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';

    if (!file.type.startsWith('image/')) { setError('Выберите изображение'); return; }
    if (file.size > 10 * 1024 * 1024) { setError('Файл не должен превышать 10MB'); return; }

    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('userId', currentUser.user_id);
      formData.append('description', '');
      if (selectedUploadAlbumId) {
        formData.append('albumId', selectedUploadAlbumId);
      }

      const res = await fetch(`${API_BASE_URL}/api/gallery/upload`, {
        method: 'POST',
        body: formData
      });
      if (!res.ok) throw new Error('Ошибка загрузки');
      // Перезагружаем галерею чтобы получить корректные данные с сервера
      if (isGlobalGallery) {
        await loadGlobalGallery();
      } else {
        await loadGallery();
        await loadAlbums();
      }
    } catch (error) {
      console.error('Ошибка загрузки:', error);
      setError('Не удалось загрузить фотографию');
    } finally {
      setUploading(false);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !selectedImage || !currentUser) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/gallery/${selectedImage.gallery_id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.user_id, content: newComment.trim() })
      });
      if (!res.ok) throw new Error('Ошибка');
      const comment = await res.json();
      setSelectedImage(prev => ({
        ...prev,
        comments: [...(prev.comments || []), comment],
        comments_count: (prev.comments_count || 0) + 1
      }));
      setImages(prev => prev.map(img =>
        img.gallery_id === selectedImage.gallery_id
          ? { ...img, comments_count: (img.comments_count || 0) + 1 }
          : img
      ));
      setNewComment('');
    } catch (error) {
      console.error('Ошибка комментария:', error);
    }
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
      } else if (diffDays < 7) {
        return `${diffDays} д назад`;
      } else {
        return date.toLocaleDateString('ru-RU', {
          day: 'numeric',
          month: 'short'
        });
      }
    } catch (error) {
      return 'Недавно';
    }
  };

  const formatTime = (dateString) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return '';
    }
  };

  const groupedImagesByAuthor = images.reduce((acc, image) => {
    const key = String(image.user_id || 'unknown');
    if (!acc[key]) {
      acc[key] = {
        user_id: image.user_id,
        user_name: image.user_name || 'Пользователь',
        user_avatar: image.user_avatar || '',
        photos: []
      };
    }
    acc[key].photos.push(image);
    return acc;
  }, {});

  const authorGroups = Object.values(groupedImagesByAuthor);

  const renderGalleryItem = (image, index) => {
    const imgSrc = (image.thumbnail_url || image.image_url || '').startsWith('http')
      ? (image.thumbnail_url || image.image_url)
      : `${API_BASE_URL}${image.thumbnail_url || image.image_url}`;

    const canDeleteImage = isOwnProfile && String(image.user_id) === String(currentUser?.user_id);

    return (
      <div
        key={image.gallery_id}
        className="vk-gallery-item"
        style={{ animationDelay: `${index * 0.05}s` }}
      >
        <div className="vk-image-wrapper" onClick={() => handleImageClick(image)}>
          <img
            src={imgSrc}
            alt={image.description || 'Фото'}
            className="vk-gallery-image"
            loading="lazy"
            onError={(e) => { e.target.style.display = 'none'; }}
          />
          <div className="vk-image-overlay">
            <div className="vk-overlay-stats">
              <div className="vk-stat">
                <FiHeart className="vk-stat-icon" />
                <span className="vk-stat-count">{image.likes_count || 0}</span>
              </div>
              <div className="vk-stat">
                <FiMessageCircle className="vk-stat-icon" />
                <span className="vk-stat-count">{image.comments_count || 0}</span>
              </div>
              <div className="vk-stat">
                <FiEye className="vk-stat-icon" />
                <span className="vk-stat-count">{image.views_count || 0}</span>
              </div>
            </div>
          </div>
        </div>
        {canDeleteImage && (
          <button
            type="button"
            className="vk-gallery-delete-btn"
            title="Удалить фото"
            onClick={(e) => { e.stopPropagation(); handleDeletePhoto(image.gallery_id); }}
          >
            <FiTrash2 />
          </button>
        )}
      </div>
    );
  };

  if (!isGlobalGallery && !profileUser) {
    return (
      <SocialSidebarLayout currentUser={currentUser} activeItem="gallery">
        <div className="vk-gallery-loading">
          <div className="vk-loading-spinner"></div>
          <p>Загружаем профиль...</p>
        </div>
      </SocialSidebarLayout>
    );
  }

  return (
    <SocialSidebarLayout currentUser={currentUser} activeItem="gallery">
    <div className="vk-gallery-container">
      {isGlobalGallery ? (
        <div className="vk-gallery-global-header">
          <h1 className="vk-gallery-global-title">Фотографии всех пользователей</h1>
          <p className="vk-gallery-global-subtitle">
            Общая лента фото, сгруппированная по авторам
          </p>
          <div className="vk-gallery-global-meta">
            <span>Авторов: {authorGroups.length}</span>
            <span>Фото: {images.length}</span>
          </div>
        </div>
      ) : (
        <div className="vk-profile-header">
          <div className="vk-profile-avatar">
            {profileUser.avatar_url ? (
              <img
                src={profileUser.avatar_url}
                alt={profileUser.name}
                className="vk-avatar-image"
              />
            ) : (
              <div className="vk-avatar-fallback large">
                {profileUser.name?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="vk-profile-info">
            <div className="vk-profile-main">
              <h1 className="vk-profile-name">{profileUser.name}</h1>
              {isOwnProfile && (
                <button
                  className="vk-edit-profile-btn"
                  onClick={() => navigate('/profile/edit')}
                >
                  Редактировать профиль
                </button>
              )}
            </div>

            {profileUser.bio && (
              <p className="vk-profile-bio">{profileUser.bio}</p>
            )}

            <div className="vk-profile-stats">
              <div className="vk-profile-stat">
                <span className="vk-stat-number">{images.length}</span>
                <span className="vk-stat-label">Фотографий</span>
              </div>
              <div className="vk-profile-stat">
                <span className="vk-stat-number">{profileUser.posts_count}</span>
                <span className="vk-stat-label">Публикаций</span>
              </div>
              <div className="vk-profile-stat">
                <span className="vk-stat-number">{profileUser.friends_count}</span>
                <span className="vk-stat-label">Друзей</span>
              </div>
              <div className="vk-profile-stat">
                <span className="vk-stat-number">{profileUser.followers_count}</span>
                <span className="vk-stat-label">Подписчиков</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gallery Tabs */}
      {!isGlobalGallery && <div className="vk-gallery-tabs">
        <button 
          type="button"
          className={`vk-tab ${activeTab === 'photos' ? 'active' : ''}`}
          onClick={() => setActiveTab('photos')}
        >
          <FiGrid className="vk-tab-icon" />
          <span>Фотографии</span>
          <span className="vk-tab-count">{images.length}</span>
        </button>
        <button 
          type="button"
          className={`vk-tab ${activeTab === 'tags' ? 'active' : ''}`}
          onClick={() => setActiveTab('tags')}
        >
          <FiUsers className="vk-tab-icon" />
          <span>Отметки</span>
          <span className="vk-tab-count">{taggedPhotos.length}</span>
        </button>
        <button 
          type="button"
          className={`vk-tab ${activeTab === 'albums' ? 'active' : ''}`}
          onClick={() => setActiveTab('albums')}
        >
          <BsImages className="vk-tab-icon" />
          <span>Альбомы</span>
          <span className="vk-tab-count">{albums.length}</span>
        </button>
      </div>}

      {/* Content */}
      <div className="vk-gallery-content">
        {/* Upload Button for Own Profile */}
        {isOwnProfile && (
          <div className="vk-upload-section">
            <div className="vk-upload-controls">
              <label className="vk-upload-select-label">Загружать в альбом:</label>
              <select
                className="vk-upload-select"
                value={selectedUploadAlbumId}
                onChange={(e) => setSelectedUploadAlbumId(e.target.value)}
              >
                <option value="">Без альбома</option>
                {albums.map((album) => (
                  <option key={album.album_id} value={String(album.album_id)}>
                    {album.title}
                  </option>
                ))}
              </select>
            </div>
            <button 
              type="button"
              className={`vk-upload-btn large${uploading ? ' uploading' : ''}`}
              onClick={handleUploadClick}
              disabled={uploading}
            >
              <FiImage className="vk-upload-icon" />
              <span>{uploading ? 'Загрузка...' : 'Добавить фотографию'}</span>
            </button>
            <p className="vk-upload-hint">
              Поделитесь своими лучшими моментами с друзьями
            </p>
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'photos' && (
          <>
            {loading ? (
              <div className="vk-gallery-loading">
                <div className="vk-loading-spinner"></div>
                <p>Загружаем фотографии...</p>
              </div>
            ) : error ? (
              <div className="vk-gallery-error">
                <FiImage className="vk-error-icon" />
                <h3>Ошибка загрузки</h3>
                <p>{error}</p>
                <button 
                  type="button"
                  className="vk-retry-btn"
                  onClick={isGlobalGallery ? loadGlobalGallery : loadGallery}
                >
                  Попробовать снова
                </button>
              </div>
            ) : images.length === 0 ? (
              <div className="vk-gallery-empty">
                <div className="vk-empty-icon">
                  <BsImages />
                </div>
                <h3>Фотографий пока нет</h3>
                <p>
                  {isGlobalGallery
                    ? 'Пока никто не загрузил фотографии'
                    : isOwnProfile
                    ? 'Начните добавлять свои фотографии в коллекцию' 
                    : `${profileUser.name} еще не добавил фотографии`}
                </p>
                {isOwnProfile && (
                  <button 
                    type="button"
                    className="vk-upload-first-btn"
                    onClick={handleUploadClick}
                  >
                    <FiImage className="vk-upload-icon" />
                    Добавить первую фотографию
                  </button>
                )}
              </div>
            ) : (
              isGlobalGallery ? (
                <div className="vk-gallery-by-authors">
                  {authorGroups.map((group) => (
                    <section className="vk-gallery-author-section" key={group.user_id}>
                      <div className="vk-gallery-author-section-header">
                        <div className="vk-gallery-author-section-avatar">
                          {group.user_avatar ? (
                            <img
                              src={group.user_avatar.startsWith('http') ? group.user_avatar : `${API_BASE_URL}${group.user_avatar}`}
                              alt={group.user_name}
                            />
                          ) : (
                            <div className="vk-avatar-fallback small">
                              {group.user_name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                          )}
                        </div>
                        <div className="vk-gallery-author-section-info">
                          <h3>{group.user_name}</h3>
                          <p>{group.photos.length} фото</p>
                        </div>
                      </div>

                      <div className="vk-gallery-grid">
                        {group.photos.map((image, idx) => renderGalleryItem(image, idx))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="vk-gallery-grid">
                  {images.map((image, index) => renderGalleryItem(image, index))}
                </div>
              )
            )}
          </>
        )}

        {/* Tags Tab */}
        {activeTab === 'tags' && (
          <div className="vk-gallery-empty">
            <div className="vk-empty-icon">
              <FiUsers size={48} />
            </div>
            <h3>Отметки</h3>
            <p>
              {isOwnProfile 
                ? 'Здесь будут фото, на которых вы отмечены' 
                : `Нет доступных отметок`}
            </p>
          </div>
        )}

        {/* Albums Tab */}
        {activeTab === 'albums' && (
          <div className="vk-albums-section">
            {isOwnProfile && (
              <div className="vk-album-create-card">
                <h3>Создать альбом</h3>
                <div className="vk-album-form-row">
                  <input
                    type="text"
                    className="vk-album-input"
                    placeholder="Название альбома"
                    value={newAlbumTitle}
                    onChange={(e) => setNewAlbumTitle(e.target.value)}
                    maxLength={255}
                  />
                </div>
                <div className="vk-album-form-row">
                  <textarea
                    className="vk-album-textarea"
                    placeholder="Описание (необязательно)"
                    value={newAlbumDescription}
                    onChange={(e) => setNewAlbumDescription(e.target.value)}
                    rows={3}
                  />
                </div>
                <button
                  type="button"
                  className="vk-upload-first-btn"
                  onClick={handleCreateAlbum}
                  disabled={creatingAlbum}
                >
                  {creatingAlbum ? 'Создание...' : '+ Создать альбом'}
                </button>
              </div>
            )}

            {albumsError && <div className="vk-albums-error">{albumsError}</div>}

            {albumsLoading ? (
              <div className="vk-gallery-loading">
                <div className="vk-loading-spinner"></div>
                <p>Загружаем альбомы...</p>
              </div>
            ) : albums.length === 0 ? (
              <div className="vk-gallery-empty">
                <div className="vk-empty-icon">
                  <BsImages size={48} />
                </div>
                <h3>Альбомов пока нет</h3>
                <p>
                  {isOwnProfile
                    ? 'Создайте первый альбом, чтобы группировать фотографии'
                    : 'Пользователь пока не создал альбомы'}
                </p>
              </div>
            ) : (
              <div className="vk-albums-grid">
                {albums.map((album) => {
                  const coverSrc = album.cover_image_url
                    ? (album.cover_image_url.startsWith('http')
                      ? album.cover_image_url
                      : `${API_BASE_URL}${album.cover_image_url}`)
                    : null;

                  return (
                    <div key={album.album_id} className="vk-album-card">
                      <div className="vk-album-cover">
                        {coverSrc ? (
                          <img src={coverSrc} alt={album.title} className="vk-album-cover-image" />
                        ) : (
                          <div className="vk-album-cover-empty">
                            <BsImages size={28} />
                          </div>
                        )}
                      </div>
                      <div className="vk-album-info">
                        <h4 className="vk-album-title">{album.title}</h4>
                        {album.description && (
                          <p className="vk-album-description">{album.description}</p>
                        )}
                        <div className="vk-album-meta">
                          <span>{album.photo_count || 0} фото</span>
                        </div>
                      </div>
                      {isOwnProfile && (
                        <button
                          type="button"
                          className="vk-album-delete-btn"
                          onClick={() => handleDeleteAlbum(album.album_id)}
                          title="Удалить альбом"
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* File Input (hidden) */}
      {isOwnProfile && (
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept="image/*"
          style={{ display: 'none' }}
        />
      )}

      {/* Image Modal */}
      {selectedImage && (
        <ImageModal
          image={selectedImage}
          onClose={closeImageModal}
          onLike={() => handleLike(selectedImage.gallery_id, selectedImage.is_liked)}
          onBookmark={() => handleBookmark(selectedImage.gallery_id, selectedImage.is_bookmarked)}
          onShare={() => handleShare(selectedImage)}
          onDelete={() => handleDeletePhoto(selectedImage.gallery_id)}
          newComment={newComment}
          setNewComment={setNewComment}
          onAddComment={handleAddComment}
          formatDate={formatDate}
          formatTime={formatTime}
          currentUser={currentUser}
          isOwnProfile={isOwnProfile}
        />
      )}
    </div>
    </SocialSidebarLayout>
  );
};

const ImageModal = ({ 
  image, 
  onClose, 
  onLike, 
  onBookmark, 
  onShare,
  onDelete,
  newComment,
  setNewComment,
  onAddComment,
  formatDate,
  formatTime,
  currentUser,
  isOwnProfile
}) => {
  const commentInputRef = useRef(null);
  const commentsContainerRef = useRef(null);

  useEffect(() => {
    // Фокусируемся на поле ввода комментария при открытии
    if (commentInputRef.current) {
      setTimeout(() => {
        commentInputRef.current?.focus();
      }, 300);
    }
  }, []);

  useEffect(() => {
    // Прокручиваем к новым комментариям
    if (commentsContainerRef.current) {
      commentsContainerRef.current.scrollTop = 0;
    }
  }, [image.comments]);

  const handleCommentKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onAddComment();
    }
  };

  return (
    <div className="vk-image-modal" onClick={onClose}>
      <div className="vk-gallery-modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Close Button */}
        <button className="vk-gallery-modal-close" onClick={onClose}>
          <FiX />
        </button>

        {/* Image Container */}
        <div className="vk-modal-image-container">
          <img
            src={(image.image_url || '').startsWith('http') ? image.image_url : `${API_BASE_URL}${image.image_url}`}
            alt={image.title}
            className="vk-modal-image"
            onError={(e) => {
              console.error('Error loading image in modal:', image.image_url);
            }}
          />
        </div>

        {/* Side Panel */}
        <div className="vk-modal-side-panel">
          {/* Header - Author Info */}
          <div className="vk-author-section">
            <div className="vk-author-info">
              <div className="vk-author-avatar">
                {image.user_avatar ? (
                  <img src={(image.user_avatar || '').startsWith('http') ? image.user_avatar : `${API_BASE_URL}${image.user_avatar}`} alt={image.user_name} />
                ) : (
                  <div className="vk-avatar-fallback">
                    {image.user_name?.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="vk-author-details">
                <h3 className="vk-author-name">{image.user_name}</h3>
                <div className="vk-post-date">
                  <FiCalendar className="vk-date-icon" />
                  {formatDate(image.created_at)} в {formatTime(image.created_at)}
                </div>
              </div>
            </div>
            
            <button className="vk-more-btn">
              <FiMoreVertical />
            </button>
            {isOwnProfile && onDelete && (
              <button className="vk-delete-modal-btn" onClick={onDelete} title="Удалить фото">
                <FiTrash2 />
              </button>
            )}
          </div>

          {/* Image Info */}
          <div className="vk-image-details">
            <h2 className="vk-image-title">{image.title}</h2>
            {image.description && (
              <p className="vk-image-description">{image.description}</p>
            )}
          </div>

          {/* Stats */}
          <div className="vk-stats-section">
            <div className="vk-stat-row">
              <div className="vk-stat-item">
                <div className="vk-stat-icon">
                  <FiHeart />
                </div>
                <div className="vk-stat-content">
                  <span className="vk-stat-number">{(image.likes_count || 0).toLocaleString()}</span>
                  <span className="vk-stat-label">Лайков</span>
                </div>
              </div>
              
              <div className="vk-stat-item">
                <div className="vk-stat-icon">
                  <FiMessageCircle />
                </div>
                <div className="vk-stat-content">
                  <span className="vk-stat-number">{(image.comments_count || 0).toLocaleString()}</span>
                  <span className="vk-stat-label">Комментариев</span>
                </div>
              </div>
              
              <div className="vk-stat-item">
                <div className="vk-stat-icon">
                  <FiEye />
                </div>
                <div className="vk-stat-content">
                  <span className="vk-stat-number">{(image.views_count || 0).toLocaleString()}</span>
                  <span className="vk-stat-label">Просмотров</span>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="vk-actions-section">
            <button 
              className={`vk-action-btn ${image.is_liked ? 'liked' : ''}`}
              onClick={onLike}
              title={image.is_liked ? 'Убрать лайк' : 'Поставить лайк'}
            >
              {image.is_liked ? (
                <BsHeartFill className="vk-action-icon" />
              ) : (
                <FiHeart className="vk-action-icon" />
              )}
              <span className="vk-action-text">Нравится</span>
            </button>
            
            <button 
              className="vk-action-btn"
              onClick={() => commentInputRef.current?.focus()}
              title="Комментировать"
            >
              <FiMessageCircle className="vk-action-icon" />
              <span className="vk-action-text">Комментировать</span>
            </button>
            
            <button 
              className="vk-action-btn"
              onClick={onShare}
              title="Поделиться"
            >
              <FiShare2 className="vk-action-icon" />
              <span className="vk-action-text">Поделиться</span>
            </button>
            
            <button 
              className={`vk-action-btn ${image.is_bookmarked ? 'bookmarked' : ''}`}
              onClick={onBookmark}
              title={image.is_bookmarked ? 'Убрать из сохранённых' : 'Сохранить'}
            >
              {image.is_bookmarked ? (
                <BsBookmarkFill className="vk-action-icon" />
              ) : (
                <FiBookmark className="vk-action-icon" />
              )}
            </button>
          </div>

          {/* Comments Section */}
          <div className="vk-comments-section">
            <div className="vk-comments-header">
              <h4>Комментарии ({image.comments_count})</h4>
            </div>
            
            {/* Comments List */}
            <div 
              className="vk-comments-list"
              ref={commentsContainerRef}
            >
              {image.comments.length === 0 ? (
                <div className="vk-no-comments">
                  <FiMessageCircle className="vk-no-comments-icon" />
                  <p>Пока нет комментариев</p>
                  <p className="vk-no-comments-hint">
                    {isOwnProfile 
                      ? 'Ваши друзья могут оставить комментарий' 
                      : 'Будьте первым, кто оставит комментарий!'}
                  </p>
                </div>
              ) : (
                image.comments.map((comment) => (
                  <div key={comment.comment_id} className="vk-comment-item">
                    <div className="vk-comment-avatar">
                      {comment.user_avatar ? (
                        <img src={(comment.user_avatar || '').startsWith('http') ? comment.user_avatar : `${API_BASE_URL}${comment.user_avatar}`} alt={comment.user_name} />
                      ) : (
                        <div className="vk-avatar-fallback small">
                          {comment.user_name?.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    
                    <div className="vk-comment-content">
                      <div className="vk-comment-header">
                        <span className="vk-comment-author">{comment.user_name}</span>
                        <span className="vk-comment-time">{formatDate(comment.created_at)}</span>
                      </div>
                      <p className="vk-comment-text">{comment.content}</p>
                      
                      <div className="vk-comment-actions">
                        <button className="vk-comment-like-btn">
                          <FiThumbsUp />
                          <span>{comment.likes_count}</span>
                        </button>
                        <button className="vk-comment-reply-btn">Ответить</button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Add Comment */}
            {currentUser && (
              <div className="vk-add-comment">
                <div className="vk-comment-avatar">
                  {currentUser?.avatar_url ? (
                    <img src={(currentUser.avatar_url || '').startsWith('http') ? currentUser.avatar_url : `${API_BASE_URL}${currentUser.avatar_url}`} alt={currentUser.name} />
                  ) : (
                    <div className="vk-avatar-fallback small">
                      {currentUser?.name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                </div>
                
                <div className="vk-comment-input-wrapper">
                  <input
                    ref={commentInputRef}
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyPress={handleCommentKeyPress}
                    placeholder="Добавьте комментарий..."
                    className="vk-comment-input"
                  />
                  <button 
                    className="vk-comment-send-btn"
                    onClick={onAddComment}
                    disabled={!newComment.trim()}
                    title="Отправить комментарий"
                  >
                    <FiSend />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Gallery;