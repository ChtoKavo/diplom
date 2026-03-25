import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiPlay, FiPause, FiVolume2, FiVolumeX, FiHeart, 
  FiShare2, FiDownload, FiClock, FiEye, FiThumbsUp,
  FiUser, FiGrid, FiList, FiSearch, FiPlus, FiSkipBack,
  FiSkipForward, FiMaximize, FiMinimize, FiSettings
} from 'react-icons/fi';
import { BsHeartFill, BsPlayCircle, BsThreeDotsVertical } from 'react-icons/bs';
import { MdVideoLibrary, MdPlaylistPlay, MdHighQuality } from 'react-icons/md';
import { PiPictureInPictureBold } from 'react-icons/pi';
import './VideoPlayer.css';

const Videos = ({ currentUser, isMobile }) => {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const progressRef = useRef(null);
  const containerRef = useRef(null);
  
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Состояние плеера
  const [currentVideo, setCurrentVideo] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPictureInPicture, setIsPictureInPicture] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [quality, setQuality] = useState('auto');
  const [showControls, setShowControls] = useState(true);
  const [controlsTimeout, setControlsTimeout] = useState(null);
  const [likedVideos, setLikedVideos] = useState(new Set());
  const [viewMode, setViewMode] = useState('grid'); // 'grid' или 'list'
  const [playlists, setPlaylists] = useState([
    { id: 1, name: 'Избранное', count: 0 },
    { id: 2, name: 'Образовательные', count: 0 },
    { id: 3, name: 'Развлечения', count: 0 }
  ]);

  const API_BASE_URL = 'http://151.247.196.66:5001';

  // Моковые данные для демонстрации
  const mockVideos = [
    {
      post_id: 1,
      title: 'Как создать современный интерфейс на React',
      author_name: 'React Mastery',
      description: 'Подробный гайд по созданию современных интерфейсов с использованием React и Tailwind CSS',
      duration: 360, // 6 минут
      video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      thumbnail_url: 'https://picsum.photos/seed/video1/600/400',
      views_count: 12500,
      likes_count: 850,
      comments_count: 120,
      shares_count: 45,
      uploaded_at: '2024-01-15T10:30:00Z',
      is_liked: false,
      category: 'Образование'
    },
    {
      post_id: 2,
      title: 'Путешествие по Японии: Токио и Киото',
      author_name: 'Travel Explorers',
      description: 'Незабываемое путешествие по самым красивым местам Японии',
      duration: 480, // 8 минут
      video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
      thumbnail_url: 'https://picsum.photos/seed/video2/600/400',
      views_count: 25600,
      likes_count: 2100,
      comments_count: 350,
      shares_count: 120,
      uploaded_at: '2024-01-14T14:20:00Z',
      is_liked: true,
      category: 'Путешествия'
    },
    {
      post_id: 3,
      title: 'Приготовление идеального стейка',
      author_name: 'Chef Gordon',
      description: 'Секреты приготовления идеального стейка от шеф-повара',
      duration: 420, // 7 минут
      video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      thumbnail_url: 'https://picsum.photos/seed/video3/600/400',
      views_count: 18900,
      likes_count: 1560,
      comments_count: 280,
      shares_count: 95,
      uploaded_at: '2024-01-13T09:15:00Z',
      is_liked: false,
      category: 'Кулинария'
    },
    {
      post_id: 4,
      title: 'Тренировка всего тела за 20 минут',
      author_name: 'FitLife Gym',
      description: 'Эффективная тренировка для поддержания формы в домашних условиях',
      duration: 1200, // 20 минут
      video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      thumbnail_url: 'https://picsum.photos/seed/video4/600/400',
      views_count: 34200,
      likes_count: 2980,
      comments_count: 420,
      shares_count: 180,
      uploaded_at: '2024-01-12T16:45:00Z',
      is_liked: true,
      category: 'Спорт'
    },
    {
      post_id: 5,
      title: 'Обзор нового MacBook Pro M3',
      author_name: 'Tech Review',
      description: 'Детальный обзор нового MacBook Pro с процессором M3',
      duration: 900, // 15 минут
      video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      thumbnail_url: 'https://picsum.photos/seed/video5/600/400',
      views_count: 45600,
      likes_count: 3890,
      comments_count: 560,
      shares_count: 240,
      uploaded_at: '2024-01-11T11:30:00Z',
      is_liked: false,
      category: 'Технологии'
    },
    {
      post_id: 6,
      title: 'Как играть на гитаре: Базовые аккорды',
      author_name: 'Music Lessons',
      description: 'Урок для начинающих: первые аккорды и простые песни',
      duration: 600, // 10 минут
      video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
      thumbnail_url: 'https://picsum.photos/seed/video6/600/400',
      views_count: 17800,
      likes_count: 1450,
      comments_count: 210,
      shares_count: 85,
      uploaded_at: '2024-01-10T08:45:00Z',
      is_liked: false,
      category: 'Музыка'
    }
  ];

  useEffect(() => {
    // Имитация загрузки
    setTimeout(() => {
      setVideos(mockVideos);
      setLoading(false);
    }, 1000);
    
    // Реальная загрузка
    // loadVideos();
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.playbackRate = playbackRate;
    }
  }, [volume, playbackRate]);

  useEffect(() => {
    // Обработчик для скрытия контролов через 3 секунды бездействия
    const handleMouseMove = () => {
      setShowControls(true);
      
      if (controlsTimeout) {
        clearTimeout(controlsTimeout);
      }
      
      const timeout = setTimeout(() => {
        if (isPlaying) {
          setShowControls(false);
        }
      }, 3000);
      
      setControlsTimeout(timeout);
    };
    
    const container = containerRef.current;
    if (container && isPlaying) {
      container.addEventListener('mousemove', handleMouseMove);
      handleMouseMove();
    }
    
    return () => {
      if (controlsTimeout) {
        clearTimeout(controlsTimeout);
      }
      if (container) {
        container.removeEventListener('mousemove', handleMouseMove);
      }
    };
  }, [isPlaying, controlsTimeout]);

  const loadVideos = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await fetch(`${API_BASE_URL}/api/posts?media_type=video`);
      
      if (!response.ok) {
        throw new Error('Ошибка загрузки видео');
      }
      
      const data = await response.json();
      const videosList = Array.isArray(data.posts || data) ? (data.posts || data) : [];
      
      setVideos(videosList);
      
    } catch (error) {
      console.error('Ошибка загрузки видео:', error);
      setError('Не удалось загрузить видео');
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, [API_BASE_URL]);

  // Обработчики видеоплеера
  const handlePlayPause = useCallback(() => {
    if (!videoRef.current) return;
    
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(console.error);
    }
    setIsPlaying(!isPlaying);
    setShowControls(true);
  }, [isPlaying]);

  const handleVideoSelect = useCallback((video) => {
    setCurrentVideo(video);
    setIsPlaying(true);
    
    if (videoRef.current) {
      setTimeout(() => {
        videoRef.current.play().catch(console.error);
      }, 100);
    }
  }, []);

  const handleTimeUpdate = useCallback(() => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      setDuration(videoRef.current.duration || 0);
    }
  }, []);

  const handleProgressClick = useCallback((e) => {
    if (!videoRef.current || !progressRef.current) return;
    
    const rect = progressRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    videoRef.current.currentTime = percent * duration;
  }, [duration]);

  const handleVolumeChange = useCallback((e) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  }, []);

  const toggleMute = useCallback(() => {
    if (isMuted) {
      setVolume(0.7);
    } else {
      setVolume(0);
    }
    setIsMuted(!isMuted);
  }, [isMuted]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  }, []);

  const togglePictureInPicture = useCallback(async () => {
    if (!document.pictureInPictureElement && videoRef.current) {
      try {
        await videoRef.current.requestPictureInPicture();
        setIsPictureInPicture(true);
      } catch (error) {
        console.error('Ошибка PiP:', error);
      }
    } else if (document.pictureInPictureElement) {
      try {
        await document.exitPictureInPicture();
        setIsPictureInPicture(false);
      } catch (error) {
        console.error('Ошибка выхода из PiP:', error);
      }
    }
  }, []);

  const toggleLike = useCallback((videoId) => {
    setLikedVideos(prev => {
      const newSet = new Set(prev);
      if (newSet.has(videoId)) {
        newSet.delete(videoId);
      } else {
        newSet.add(videoId);
      }
      return newSet;
    });
    
    setVideos(prev => prev.map(video => 
      video.post_id === videoId 
        ? { ...video, is_liked: !video.is_liked, likes_count: video.likes_count + (video.is_liked ? -1 : 1) }
        : video
    ));
    
    if (currentVideo?.post_id === videoId) {
      setCurrentVideo(prev => ({
        ...prev,
        is_liked: !prev.is_liked,
        likes_count: prev.likes_count + (prev.is_liked ? -1 : 1)
      }));
    }
  }, [currentVideo]);

  const formatTime = useCallback((seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const formatCount = useCallback((count) => {
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  }, []);

  const filteredVideos = videos.filter(video => 
    video.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    video.author_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    video.category?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handlePlaybackRateChange = useCallback((rate) => {
    setPlaybackRate(rate);
  }, []);

  const handleQualityChange = useCallback((quality) => {
    setQuality(quality);
    // Здесь можно добавить логику изменения качества видео
  }, []);

  const handleDownload = useCallback((video) => {
    const link = document.createElement('a');
    link.href = video.video_url;
    link.download = `${video.title}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const handleShare = useCallback((video) => {
    if (navigator.share) {
      navigator.share({
        title: video.title,
        text: video.description || `Смотрите "${video.title}" от ${video.author_name}`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Ссылка на видео скопирована');
    }
  }, []);

  const handleAddToPlaylist = useCallback((playlistId, videoId) => {
    setPlaylists(prev => prev.map(playlist => 
      playlist.id === playlistId 
        ? { ...playlist, count: playlist.count + 1 }
        : playlist
    ));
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
    } catch (error) {
      return 'Недавно';
    }
  }, []);

  const categories = [...new Set(videos.map(v => v.category).filter(Boolean))];

  return (
    <div className="vk-videos-container">
      {/* Header */}
      <div className="vk-videos-header">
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
        {/* Video Player */}
        {currentVideo && (
          <div 
            className="vk-video-player-wrapper"
            ref={containerRef}
            onDoubleClick={toggleFullscreen}
          >
            <div className="vk-video-player">
              {/* Video Element */}
              <video
                ref={videoRef}
                src={currentVideo.video_url}
                className="vk-video-element"
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleTimeUpdate}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                onClick={handlePlayPause}
              />
              
              {/* Video Overlay Controls */}
              <div 
                className={`vk-video-overlay ${showControls ? 'show' : ''}`}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Play/Pause Button */}
                <button 
                  className="vk-video-play-btn"
                  onClick={handlePlayPause}
                >
                  {isPlaying ? <FiPause /> : <FiPlay />}
                </button>
                
                {/* Video Controls Bar */}
                <div className="vk-video-controls">
                  {/* Progress Bar */}
                  <div 
                    className="vk-progress-container"
                    ref={progressRef}
                    onClick={handleProgressClick}
                  >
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
                  
                  {/* Time and Controls */}
                  <div className="vk-controls-bottom">
                    <div className="vk-time-info">
                      <span className="vk-current-time">{formatTime(currentTime)}</span>
                      <span className="vk-time-separator">/</span>
                      <span className="vk-duration">{formatTime(duration)}</span>
                    </div>
                    
                    <div className="vk-controls-left">
                      <button 
                        className="vk-control-btn"
                        onClick={handlePlayPause}
                      >
                        {isPlaying ? <FiPause /> : <FiPlay />}
                      </button>
                      
                      <div className="vk-volume-control">
                        <button 
                          className="vk-control-btn"
                          onClick={toggleMute}
                        >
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
                      
                      <button 
                        className="vk-control-btn"
                        onClick={togglePictureInPicture}
                        title="Картинка в картинке"
                      >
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
            
            {/* Video Info */}
            <div className="vk-video-info">
              <h2 className="vk-video-title">{currentVideo.title}</h2>
              
              <div className="vk-video-meta">
                <div className="vk-video-stats">
                  <div className="vk-stat">
                    <FiEye className="vk-stat-icon" />
                    <span>{formatCount(currentVideo.views_count)} просмотров</span>
                  </div>
                  <div className="vk-stat">
                    <FiClock className="vk-stat-icon" />
                    <span>{formatDate(currentVideo.uploaded_at)}</span>
                  </div>
                  <div className="vk-stat">
                    {currentVideo.category && (
                      <span className="vk-category-badge">{currentVideo.category}</span>
                    )}
                  </div>
                </div>
                
                <div className="vk-video-actions">
                  <button 
                    className={`vk-action-btn ${likedVideos.has(currentVideo.post_id) || currentVideo.is_liked ? 'liked' : ''}`}
                    onClick={() => toggleLike(currentVideo.post_id)}
                  >
                    {likedVideos.has(currentVideo.post_id) || currentVideo.is_liked ? (
                      <BsHeartFill className="vk-action-icon" />
                    ) : (
                      <FiHeart className="vk-action-icon" />
                    )}
                    <span>{formatCount(currentVideo.likes_count)}</span>
                  </button>
                  
                  <button 
                    className="vk-action-btn"
                    onClick={() => handleShare(currentVideo)}
                  >
                    <FiShare2 className="vk-action-icon" />
                    <span>{formatCount(currentVideo.shares_count)}</span>
                  </button>
                  
                  <button 
                    className="vk-action-btn"
                    onClick={() => handleDownload(currentVideo)}
                  >
                    <FiDownload className="vk-action-icon" />
                    <span>Скачать</span>
                  </button>
                  
                  <div className="vk-add-to-playlist">
                    <select 
                      className="vk-playlist-select"
                      onChange={(e) => handleAddToPlaylist(parseInt(e.target.value), currentVideo.post_id)}
                      defaultValue=""
                    >
                      <option value="" disabled>Добавить в плейлист...</option>
                      {playlists.map(playlist => (
                        <option key={playlist.id} value={playlist.id}>
                          {playlist.name} ({playlist.count})
                        </option>
                      ))}
                    </select>
                    <button className="vk-add-btn">
                      <FiPlus />
                    </button>
                  </div>
                </div>
              </div>
              
              {currentVideo.description && (
                <div className="vk-video-description">
                  <p>{currentVideo.description}</p>
                </div>
              )}
              
              {/* Author Info */}
              <div className="vk-author-info">
                <div className="vk-author-avatar">
                  <FiUser className="vk-avatar-icon" />
                </div>
                <div className="vk-author-details">
                  <div className="vk-author-name">{currentVideo.author_name}</div>
                  <button className="vk-subscribe-btn">Подписаться</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Videos List */}
        <div className="vk-videos-list-section">
          <div className="vk-section-header">
            <h3>
              {currentVideo ? 'Рекомендуем посмотреть' : 'Все видео'}
              <span className="vk-videos-count"> ({filteredVideos.length})</span>
            </h3>
            
            {categories.length > 0 && (
              <div className="vk-categories-filter">
                <button 
                  className={`vk-category-btn ${!searchQuery ? 'active' : ''}`}
                  onClick={() => setSearchQuery('')}
                >
                  Все
                </button>
                {categories.map(category => (
                  <button
                    key={category}
                    className={`vk-category-btn ${searchQuery === category ? 'active' : ''}`}
                    onClick={() => setSearchQuery(category)}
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
              <p>{searchQuery ? 'Попробуйте другой запрос' : 'Начните добавлять видео в постах'}</p>
            </div>
          ) : (
            <div className={`vk-videos-${viewMode}`}>
              {filteredVideos
                .filter(video => video.post_id !== currentVideo?.post_id)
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
  );
};

export default Videos;