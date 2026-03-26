import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FiPlay, FiPause, FiVolume2, FiVolumeX, FiHeart,
  FiShare2, FiDownload, FiClock, FiEye,
  FiUser, FiGrid, FiList, FiSearch, FiPlus, FiBookmark,
  FiMaximize, FiMinimize, FiSettings
} from 'react-icons/fi';
import { BsHeartFill, BsPlayCircle, BsThreeDotsVertical, BsBookmarkFill } from 'react-icons/bs';
import { MdVideoLibrary, MdHighQuality } from 'react-icons/md';
import { PiPictureInPictureBold } from 'react-icons/pi';
import {
  clearVideoUploadState,
  getVideoUploadState,
  subscribeVideoUpload
} from './videoUploadManager';
import SocialSidebarLayout from './SocialSidebarLayout';
import './VideoPlayer.css';

const API_BASE_URL = 'http://151.247.196.66:5001';
const VIDEO_EXTENSIONS_REGEX = /\.(mp4|mov|avi|mkv|webm|m4v|ogg)(\?|#|$)/i;
const IMAGE_EXTENSIONS_REGEX = /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?|#|$)/i;

const toAbsoluteUrl = (url = '') => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

const isVideoUrl = (url = '') => url.includes('/uploads/videos/') || VIDEO_EXTENSIONS_REGEX.test(url);
const isImageUrl = (url = '') => (
  url.includes('/uploads/images/') ||
  url.includes('/uploads/gallery/') ||
  IMAGE_EXTENSIONS_REGEX.test(url)
);

const mapPostToVideoItem = (post = {}) => {
  const mediaUrls = [post.image_url, ...(Array.isArray(post.images) ? post.images : [])].filter(Boolean);
  const uniqueMedia = [...new Set(mediaUrls)];
  const videoUrl = uniqueMedia.find(isVideoUrl);

  if (!videoUrl) {
    return null;
  }

  const imageUrl = uniqueMedia.find(isImageUrl) || '';
  const content = String(post.content || '').trim();
  const fallbackTitle = content
    ? `${content.slice(0, 70)}${content.length > 70 ? '…' : ''}`
    : `Видео #${post.post_id}`;

  return {
    post_id: post.post_id,
    title: post.title || fallbackTitle,
    author_name: post.author_name || 'Пользователь',
    description: content,
    duration: Number(post.duration) || 0,
    video_url: toAbsoluteUrl(videoUrl),
    thumbnail_url: toAbsoluteUrl(imageUrl),
    views_count: Number(post.views_count) || 0,
    likes_count: Number(post.likes_count) || 0,
    comments_count: Number(post.comments_count) || 0,
    shares_count: Number(post.shares_count) || 0,
    uploaded_at: post.created_at || new Date().toISOString(),
    is_liked: Boolean(post.is_liked),
    is_bookmarked: Boolean(post.is_bookmarked),
    category: post.category_name || post.category || 'Видео'
  };
};

const Videos = ({ currentUser }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const videoRef = useRef(null);
  const progressRef = useRef(null);
  const containerRef = useRef(null);
  const controlsTimeoutRef = useRef(null);
  const uploadHandledRef = useRef(false);
  const viewedVideosRef = useRef(new Set());

  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [uploadState, setUploadState] = useState({
    active: false,
    progress: 0,
    status: 'idle',
    message: ''
  });

  const [currentVideo, setCurrentVideo] = useState(null);
  const [isPlayerOpen, setIsPlayerOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPictureInPicture, setIsPictureInPicture] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [quality, setQuality] = useState('auto');
  const [showControls, setShowControls] = useState(true);
  const [likedVideos, setLikedVideos] = useState(new Set());
  const [bookmarkedVideos, setBookmarkedVideos] = useState(new Set());
  const [viewMode, setViewMode] = useState('list');
  const [playlists, setPlaylists] = useState([
    { id: 1, name: 'Избранное', count: 0 },
    { id: 2, name: 'Образовательные', count: 0 },
    { id: 3, name: 'Развлечения', count: 0 }
  ]);

  const loadVideos = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({ page: '1', limit: '100' });
      if (currentUser?.user_id) {
        params.set('user_id', String(currentUser.user_id));
      }

      const response = await fetch(`${API_BASE_URL}/api/posts?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Ошибка загрузки видео');
      }

      const data = await response.json();
      const posts = Array.isArray(data.posts || data) ? (data.posts || data) : [];
      const loadedVideos = posts.map(mapPostToVideoItem).filter(Boolean);

      setVideos(loadedVideos);
      setLikedVideos(new Set(loadedVideos.filter(video => video.is_liked).map(video => video.post_id)));
      setBookmarkedVideos(new Set(loadedVideos.filter(video => video.is_bookmarked).map(video => video.post_id)));
      return loadedVideos;
    } catch (loadError) {
      console.error('Ошибка загрузки видео:', loadError);
      setError('Не удалось загрузить видео');
      setVideos([]);
      setLikedVideos(new Set());
      setBookmarkedVideos(new Set());
      return [];
    } finally {
      setLoading(false);
    }
  }, [currentUser?.user_id]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  useEffect(() => {
    setUploadState(getVideoUploadState());

    const unsubscribe = subscribeVideoUpload((nextState) => {
      setUploadState(nextState);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const hasUploadIntent = Boolean(location.state?.uploadId);
    if (hasUploadIntent) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const shouldHandleSuccess =
      uploadState.status === 'success' &&
      uploadState.uploadedPostId &&
      !uploadHandledRef.current;

    if (!shouldHandleSuccess) {
      return;
    }

    uploadHandledRef.current = true;

    (async () => {
      const loaded = await loadVideos();
      const uploadedVideo = loaded.find(video => video.post_id === uploadState.uploadedPostId);
      if (uploadedVideo) {
        setCurrentVideo(uploadedVideo);
      }

      setTimeout(() => {
        clearVideoUploadState();
        uploadHandledRef.current = false;
      }, 1400);
    })();
  }, [loadVideos, uploadState.status, uploadState.uploadedPostId]);

  useEffect(() => {
    if (!videos.length) {
      setCurrentVideo(null);
      setIsPlaying(false);
      return;
    }

    setCurrentVideo(prev => {
      if (!prev) return videos[0];
      const stillExists = videos.find(video => video.post_id === prev.post_id);
      return stillExists || videos[0];
    });
  }, [videos]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.playbackRate = playbackRate;
    }
  }, [volume, playbackRate]);

  useEffect(() => {
    if (!isPlayerOpen || !currentVideo || !videoRef.current) return;

    const videoElement = videoRef.current;
    videoElement.load();
    const playPromise = videoElement.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // noop: пользователь может нажать play вручную
      });
    }
  }, [isPlayerOpen, currentVideo?.post_id]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape' && isPlayerOpen) {
        setIsPlayerOpen(false);
        setIsPlaying(false);
        if (videoRef.current) {
          videoRef.current.pause();
        }
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isPlayerOpen]);

  useEffect(() => {
    const handleMouseMove = () => {
      setShowControls(true);

      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }

      controlsTimeoutRef.current = setTimeout(() => {
        if (isPlaying) {
          setShowControls(false);
        }
      }, 3000);
    };

    const container = containerRef.current;
    if (container && isPlaying) {
      container.addEventListener('mousemove', handleMouseMove);
      handleMouseMove();
    }

    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }

      if (container) {
        container.removeEventListener('mousemove', handleMouseMove);
      }
    };
  }, [isPlaying]);

  const handlePlayPause = useCallback(() => {
    if (!videoRef.current) return;

    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(console.error);
    }

    setShowControls(true);
  }, [isPlaying]);

  const handleVideoSelect = useCallback((video) => {
    setCurrentVideo(video);
    setIsPlayerOpen(true);
    setCurrentTime(0);
    setDuration(0);
    setShowControls(true);
    setIsBuffering(true);
  }, []);

  const closePlayerModal = useCallback(() => {
    setIsPlayerOpen(false);
    setIsPlaying(false);
    setIsBuffering(false);
    if (videoRef.current) {
      videoRef.current.pause();
    }
  }, []);

  const trackVideoView = useCallback(async (video) => {
    if (!video?.post_id || !currentUser?.user_id) return;
    if (viewedVideosRef.current.has(video.post_id)) return;

    viewedVideosRef.current.add(video.post_id);

    try {
      const response = await fetch(`${API_BASE_URL}/api/posts/${video.post_id}/view`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.user_id })
      });

      if (!response.ok) {
        throw new Error('Ошибка фиксации просмотра');
      }

      const payload = await response.json();
      const nextViews = Number(payload.views_count);
      if (!Number.isFinite(nextViews)) return;

      setVideos(prev => prev.map(item => (
        item.post_id === video.post_id
          ? { ...item, views_count: nextViews }
          : item
      )));

      setCurrentVideo(prev => (
        prev?.post_id === video.post_id
          ? { ...prev, views_count: nextViews }
          : prev
      ));
    } catch (viewError) {
      console.error('Ошибка отправки просмотра:', viewError);
      viewedVideosRef.current.delete(video.post_id);
    }
  }, [currentUser?.user_id]);

  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime || 0);
      setDuration(videoRef.current.duration || 0);
    }
  }, []);

  const handleProgressClick = useCallback((event) => {
    if (!videoRef.current || !progressRef.current || !duration) return;

    const rect = progressRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    videoRef.current.currentTime = percent * duration;
  }, [duration]);

  const handleVolumeChange = useCallback((event) => {
    const nextVolume = parseFloat(event.target.value);
    setVolume(nextVolume);
    setIsMuted(nextVolume === 0);
  }, []);

  const toggleMute = useCallback(() => {
    if (isMuted || volume === 0) {
      setVolume(0.7);
      setIsMuted(false);
      return;
    }

    setVolume(0);
    setIsMuted(true);
  }, [isMuted, volume]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
      return;
    }

    document.exitFullscreen?.();
    setIsFullscreen(false);
  }, []);

  const togglePictureInPicture = useCallback(async () => {
    if (!document.pictureInPictureElement && videoRef.current) {
      try {
        await videoRef.current.requestPictureInPicture();
        setIsPictureInPicture(true);
      } catch (pipError) {
        console.error('Ошибка PiP:', pipError);
      }
      return;
    }

    if (document.pictureInPictureElement) {
      try {
        await document.exitPictureInPicture();
        setIsPictureInPicture(false);
      } catch (pipError) {
        console.error('Ошибка выхода из PiP:', pipError);
      }
    }
  }, []);

  const toggleLike = useCallback(async (videoId) => {
    if (!currentUser?.user_id) return;

    const selected = videos.find(video => video.post_id === videoId) || currentVideo;
    if (!selected) return;

    const wasLiked = likedVideos.has(videoId) || selected.is_liked;

    setLikedVideos(prev => {
      const next = new Set(prev);
      if (wasLiked) next.delete(videoId);
      else next.add(videoId);
      return next;
    });

    setVideos(prev => prev.map(video => (
      video.post_id === videoId
        ? { ...video, is_liked: !wasLiked, likes_count: Math.max(0, video.likes_count + (wasLiked ? -1 : 1)) }
        : video
    )));

    if (currentVideo?.post_id === videoId) {
      setCurrentVideo(prev => ({
        ...prev,
        is_liked: !wasLiked,
        likes_count: Math.max(0, prev.likes_count + (wasLiked ? -1 : 1))
      }));
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/posts/${videoId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.user_id })
      });

      if (!response.ok) {
        throw new Error('Ошибка лайка');
      }

      const payload = await response.json();
      const isLiked = Boolean(payload.is_liked);
      const likesCount = Number(payload.likes_count) || 0;

      setLikedVideos(prev => {
        const next = new Set(prev);
        if (isLiked) next.add(videoId);
        else next.delete(videoId);
        return next;
      });

      setVideos(prev => prev.map(video => (
        video.post_id === videoId
          ? { ...video, is_liked: isLiked, likes_count: likesCount }
          : video
      )));

      if (currentVideo?.post_id === videoId) {
        setCurrentVideo(prev => ({ ...prev, is_liked: isLiked, likes_count: likesCount }));
      }
    } catch (likeError) {
      console.error('Ошибка обновления лайка:', likeError);

      setLikedVideos(prev => {
        const next = new Set(prev);
        if (wasLiked) next.add(videoId);
        else next.delete(videoId);
        return next;
      });

      setVideos(prev => prev.map(video => (
        video.post_id === videoId
          ? { ...video, is_liked: wasLiked, likes_count: Math.max(0, video.likes_count + (wasLiked ? 1 : -1)) }
          : video
      )));

      if (currentVideo?.post_id === videoId) {
        setCurrentVideo(prev => ({
          ...prev,
          is_liked: wasLiked,
          likes_count: Math.max(0, prev.likes_count + (wasLiked ? 1 : -1))
        }));
      }
    }
  }, [currentUser?.user_id, currentVideo, likedVideos, videos]);

  const toggleBookmark = useCallback(async (videoId) => {
    if (!currentUser?.user_id) return;

    const selected = videos.find(video => video.post_id === videoId) || currentVideo;
    if (!selected) return;

    const wasBookmarked = bookmarkedVideos.has(videoId) || selected.is_bookmarked;

    setBookmarkedVideos(prev => {
      const next = new Set(prev);
      if (wasBookmarked) next.delete(videoId);
      else next.add(videoId);
      return next;
    });

    setVideos(prev => prev.map(video => (
      video.post_id === videoId
        ? { ...video, is_bookmarked: !wasBookmarked }
        : video
    )));

    if (currentVideo?.post_id === videoId) {
      setCurrentVideo(prev => ({ ...prev, is_bookmarked: !wasBookmarked }));
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: currentUser.user_id, post_id: videoId })
      });

      if (!response.ok) {
        throw new Error('Ошибка обновления закладки');
      }

      const payload = await response.json();
      const isBookmarked = Boolean(payload.is_bookmarked);

      setBookmarkedVideos(prev => {
        const next = new Set(prev);
        if (isBookmarked) next.add(videoId);
        else next.delete(videoId);
        return next;
      });

      setVideos(prev => prev.map(video => (
        video.post_id === videoId
          ? { ...video, is_bookmarked: isBookmarked }
          : video
      )));

      if (currentVideo?.post_id === videoId) {
        setCurrentVideo(prev => ({ ...prev, is_bookmarked: isBookmarked }));
      }
    } catch (bookmarkError) {
      setBookmarkedVideos(prev => {
        const next = new Set(prev);
        if (wasBookmarked) next.add(videoId);
        else next.delete(videoId);
        return next;
      });

      setVideos(prev => prev.map(video => (
        video.post_id === videoId
          ? { ...video, is_bookmarked: wasBookmarked }
          : video
      )));

      if (currentVideo?.post_id === videoId) {
        setCurrentVideo(prev => ({ ...prev, is_bookmarked: wasBookmarked }));
      }
    }
  }, [bookmarkedVideos, currentUser?.user_id, currentVideo, videos]);

  const formatTime = useCallback((seconds) => {
    if (!seconds || Number.isNaN(seconds)) return '0:00';

    const totalSeconds = Math.floor(seconds);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const formatCount = useCallback((count) => {
    const safeCount = Number(count) || 0;
    if (safeCount >= 1000000) return `${(safeCount / 1000000).toFixed(1)}M`;
    if (safeCount >= 1000) return `${(safeCount / 1000).toFixed(1)}K`;
    return safeCount.toString();
  }, []);

  const filteredVideos = videos.filter(video => {
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery = !query ||
      String(video.title || '').toLowerCase().includes(query) ||
      String(video.author_name || '').toLowerCase().includes(query) ||
      String(video.category || '').toLowerCase().includes(query);

    const matchesCategory = selectedCategory === 'all' || video.category === selectedCategory;
    return matchesQuery && matchesCategory;
  });

  const handlePlaybackRateChange = useCallback((rate) => {
    setPlaybackRate(rate);
  }, []);

  const handleQualityChange = useCallback((nextQuality) => {
    setQuality(nextQuality);
  }, []);

  const handleDownload = useCallback((video) => {
    const link = document.createElement('a');
    link.href = video.video_url;
    link.download = `${video.title || 'video'}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const handleShare = useCallback(async (video) => {
    const shareUrl = `${window.location.origin}/videos?video=${video.post_id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: video.title,
          text: video.description || `Смотрите "${video.title}" от ${video.author_name}`,
          url: shareUrl
        });
      } catch (shareError) {
        console.error('Ошибка шаринга:', shareError);
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch (clipboardError) {
      console.error('Ошибка копирования ссылки:', clipboardError);
    }
  }, []);

  const handleAddToPlaylist = useCallback((playlistId) => {
    if (!playlistId) return;
    setPlaylists(prev => prev.map(playlist => (
      playlist.id === playlistId
        ? { ...playlist, count: playlist.count + 1 }
        : playlist
    )));
  }, []);

  const formatDate = useCallback((dateString) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now - date;
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays < 1) return 'Сегодня';
      if (diffDays < 2) return 'Вчера';
      if (diffDays < 7) return `${diffDays} дней назад`;

      return date.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (dateError) {
      return 'Недавно';
    }
  }, []);

  const categories = [...new Set(videos.map(video => video.category).filter(Boolean))];

  return (
    <SocialSidebarLayout currentUser={currentUser} activeItem="videos">
    <div className="vk-videos-container">
      {/* Header */}
      <div className="vk-videos-header">
        {uploadState.active && (
          <div className={`vk-upload-status vk-upload-status-${uploadState.status}`}>
            <div className="vk-upload-status-row">
              <span>{uploadState.message}</span>
              {uploadState.status === 'uploading' && <strong>{uploadState.progress}%</strong>}
            </div>
            {uploadState.status === 'uploading' && (
              <div className="vk-upload-progress-track">
                <div
                  className="vk-upload-progress-fill"
                  style={{ width: `${uploadState.progress}%` }}
                ></div>
              </div>
            )}
          </div>
        )}

        <div className="vk-header-main">
          <div className="vk-header-title">
            <MdVideoLibrary className="vk-header-icon" />
            <div className="vk-title-content">
              <h1>Видео</h1>
              <p className="vk-header-subtitle">Смотрите видео из постов</p>
            </div>
          </div>
          
          <div className="vk-header-stats">
            <div className="vk-stat-item">
              <span className="vk-stat-number">{videos.length}</span>
              <span className="vk-stat-label">Видео</span>
            </div>
            <div className="vk-stat-item">
              <span className="vk-stat-number">
                {formatCount(videos.reduce((sum, video) => sum + video.views_count, 0))}
              </span>
              <span className="vk-stat-label">Просмотров</span>
            </div>
          </div>
        </div>

        {/* Search and Controls */}
        <div className="vk-videos-controls">
          <div className="vk-videos-search">
            <FiSearch className="vk-search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск видео, авторов..."
              className="vk-search-input"
            />
            {searchQuery && (
              <button 
                className="vk-search-clear"
                onClick={() => setSearchQuery('')}
              >
                ✕
              </button>
            )}
          </div>
          
          <div className="vk-view-controls">
            <button
              className="vk-upload-video-btn"
              onClick={() => navigate('/videos/upload')}
              title="Загрузить видео"
            >
              <FiPlus />
              Загрузить
            </button>
            <button 
              className={`vk-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Сетка"
            >
              <FiGrid />
            </button>
            <button 
              className={`vk-view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="Список"
            >
              <FiList />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="vk-videos-content">
        {isPlayerOpen && currentVideo && (
          <div className="vk-video-modal-overlay" onClick={closePlayerModal}>
            <div className="vk-video-modal" onClick={(e) => e.stopPropagation()}>
              <button className="vk-video-modal-close" onClick={closePlayerModal}>×</button>

              <div
                className="vk-video-player-wrapper"
                ref={containerRef}
                onDoubleClick={toggleFullscreen}
              >
                <div className="vk-video-player">
                  <video
                    ref={videoRef}
                    src={currentVideo.video_url}
                    poster={currentVideo.thumbnail_url || undefined}
                    preload="auto"
                    className="vk-video-element"
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleTimeUpdate}
                    onLoadedData={() => setIsBuffering(false)}
                    onCanPlay={() => setIsBuffering(false)}
                    onWaiting={() => setIsBuffering(true)}
                    onPlay={() => {
                      setIsPlaying(true);
                      setIsBuffering(false);
                      trackVideoView(currentVideo);
                    }}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    onClick={handlePlayPause}
                    autoPlay
                  />

                  {isBuffering && (
                    <div className="vk-video-loading-overlay">
                      <div className="vk-loading-spinner"></div>
                    </div>
                  )}

                  <div
                    className={`vk-video-overlay ${showControls ? 'show' : ''}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isPlaying && (
                      <button className="vk-video-play-btn" onClick={handlePlayPause}>
                        <FiPlay />
                      </button>
                    )}

                    <div className="vk-video-controls">
                      <div className="vk-progress-container" ref={progressRef} onClick={handleProgressClick}>
                        <div
                          className="vk-progress-bar"
                          style={{ width: `${(currentTime / duration) * 100 || 0}%` }}
                        ></div>
                        <div
                          className="vk-progress-thumb"
                          style={{ left: `${(currentTime / duration) * 100 || 0}%` }}
                        ></div>
                        <div className="vk-buffer-bar"></div>
                      </div>

                      <div className="vk-controls-bottom">
                        <div className="vk-time-info">
                          <span className="vk-current-time">{formatTime(currentTime)}</span>
                          <span className="vk-time-separator">/</span>
                          <span className="vk-duration">{formatTime(duration)}</span>
                        </div>

                        <div className="vk-controls-left">
                          <button className="vk-control-btn" onClick={handlePlayPause}>
                            {isPlaying ? <FiPause /> : <FiPlay />}
                          </button>

                          <div className="vk-volume-control">
                            <button className="vk-control-btn" onClick={toggleMute}>
                              {isMuted || volume === 0 ? <FiVolumeX /> : <FiVolume2 />}
                            </button>
                            <input
                              type="range"
                              min="0"
                              max="1"
                              step="0.01"
                              value={volume}
                              onChange={handleVolumeChange}
                              className="vk-volume-slider"
                            />
                          </div>
                        </div>

                        <div className="vk-controls-right">
                          <select
                            className="vk-playback-rate"
                            value={playbackRate}
                            onChange={(e) => handlePlaybackRateChange(parseFloat(e.target.value))}
                          >
                            <option value="0.25">0.25x</option>
                            <option value="0.5">0.5x</option>
                            <option value="0.75">0.75x</option>
                            <option value="1.0">1x</option>
                            <option value="1.25">1.25x</option>
                            <option value="1.5">1.5x</option>
                            <option value="2.0">2x</option>
                          </select>

                          <button className="vk-control-btn" onClick={togglePictureInPicture} title="Картинка в картинке">
                            <PiPictureInPictureBold />
                          </button>

                          <button
                            className="vk-control-btn"
                            onClick={toggleFullscreen}
                            title={isFullscreen ? 'Выйти из полноэкранного режима' : 'Полноэкранный режим'}
                          >
                            {isFullscreen ? <FiMinimize /> : <FiMaximize />}
                          </button>

                          <button className="vk-control-btn settings-btn">
                            <FiSettings />
                            <div className="vk-settings-menu">
                              <div className="vk-settings-title">Настройки</div>
                              <div className="vk-quality-settings">
                                <div className="vk-settings-label">Качество</div>
                                <div className="vk-quality-options">
                                  {['auto', '1080p', '720p', '480p', '360p'].map(q => (
                                    <button
                                      key={q}
                                      className={`vk-quality-btn ${quality === q ? 'active' : ''}`}
                                      onClick={() => handleQualityChange(q)}
                                    >
                                      <MdHighQuality />
                                      {q === 'auto' ? 'Авто' : q}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Videos List */}
        <div className="vk-videos-list-section">
          <div className="vk-section-header">
            <h3>
              Все видео
              <span className="vk-videos-count"> ({filteredVideos.length})</span>
            </h3>
            
            {categories.length > 0 && (
              <div className="vk-categories-filter">
                <button 
                  className={`vk-category-btn ${selectedCategory === 'all' ? 'active' : ''}`}
                  onClick={() => setSelectedCategory('all')}
                >
                  Все
                </button>
                {categories.map(category => (
                  <button
                    key={category}
                    className={`vk-category-btn ${selectedCategory === category ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Loading State */}
          {loading ? (
            <div className="vk-videos-loading">
              <div className="vk-loading-spinner"></div>
              <p>Загружаем видео...</p>
            </div>
          ) : error ? (
            <div className="vk-videos-error">
              <MdVideoLibrary className="vk-error-icon" />
              <h4>Ошибка загрузки</h4>
              <p>{error}</p>
              <button 
                className="vk-retry-btn"
                onClick={loadVideos}
              >
                Попробовать снова
              </button>
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="vk-videos-empty">
              <MdVideoLibrary className="vk-empty-icon" />
              <h4>Видео не найдены</h4>
              <p>{searchQuery || selectedCategory !== 'all' ? 'Попробуйте другой фильтр' : 'Начните добавлять видео в постах'}</p>
            </div>
          ) : (
            <div className={`vk-videos-${viewMode}`}>
              {filteredVideos
                .map((video, index) => (
                  <div 
                    key={video.post_id} 
                    className={`vk-video-item ${currentVideo?.post_id === video.post_id ? 'active' : ''}`}
                    onClick={() => handleVideoSelect(video)}
                    style={{ animationDelay: `${index * 0.05}s` }}
                  >
                    <div className="vk-video-thumbnail">
                      <img
                        src={video.thumbnail_url || `https://picsum.photos/seed/video${video.post_id}/600/400`}
                        alt={video.title}
                        className="vk-thumbnail-image"
                        loading="lazy"
                        onError={(e) => {
                          e.target.style.display = 'none';
                          e.target.nextElementSibling.style.display = 'flex';
                        }}
                      />
                      <div className="vk-thumbnail-fallback">
                        <BsPlayCircle />
                      </div>
                      
                      <div className="vk-thumbnail-overlay">
                        <div className="vk-video-duration">{formatTime(video.duration)}</div>
                        <div className="vk-video-play-btn-small">
                          <FiPlay />
                        </div>
                        <div className="vk-video-views">
                          <FiEye />
                          {formatCount(video.views_count)}
                        </div>
                      </div>
                    </div>
                    
                    <div className="vk-video-item-info">
                      <div className="vk-video-item-title">{video.title}</div>
                      
                      <div className="vk-video-item-meta">
                        <div className="vk-video-item-author">{video.author_name}</div>
                        <div className="vk-video-item-stats">
                          <span className="vk-stat">
                            <FiEye className="vk-stat-icon" />
                            {formatCount(video.views_count)}
                          </span>
                          <span className="vk-stat">
                            <FiClock className="vk-stat-icon" />
                            {formatDate(video.uploaded_at)}
                          </span>
                        </div>
                      </div>
                      
                      <div className="vk-video-item-actions">
                        <button 
                          className={`vk-like-btn ${likedVideos.has(video.post_id) || video.is_liked ? 'liked' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleLike(video.post_id);
                          }}
                        >
                          {likedVideos.has(video.post_id) || video.is_liked ? (
                            <BsHeartFill />
                          ) : (
                            <FiHeart />
                          )}
                          <span>{formatCount(video.likes_count)}</span>
                        </button>

                        <button
                          className="vk-more-btn vk-bookmark-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBookmark(video.post_id);
                          }}
                          title={bookmarkedVideos.has(video.post_id) || video.is_bookmarked ? 'Убрать из закладок' : 'Добавить в закладки'}
                        >
                          {bookmarkedVideos.has(video.post_id) || video.is_bookmarked ? <BsBookmarkFill /> : <FiBookmark />}
                        </button>
                        
                        <button 
                          className="vk-more-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            // Меню дополнительных действий
                          }}
                          title="Дополнительные действия"
                        >
                          <BsThreeDotsVertical />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
    </SocialSidebarLayout>
  );
};

export default Videos;