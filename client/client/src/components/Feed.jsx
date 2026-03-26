// components/Feed.jsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './Feed.css';
import './Friends.css';
import { 
  FiHeart, FiMessageCircle, FiShare2, FiMoreVertical, FiMoreHorizontal,
  FiImage, FiVideo, FiMusic, FiMapPin, FiSmile,
  FiSend, FiSearch, FiBell, FiHome, FiUsers,
  FiBookmark, FiEye, FiRepeat, FiCalendar
} from 'react-icons/fi';
import { 
  AiFillHeart, AiOutlineHeart, AiOutlineComment,
  AiOutlineShareAlt, AiOutlineEye, AiOutlineMore
} from 'react-icons/ai';

const Feed = ({ currentUser, socket }) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [newPost, setNewPost] = useState({ content: '', images: [], privacy: 'public' });
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarAvatar, setSidebarAvatar] = useState(currentUser?.avatar_url);
  const [friendsCount, setFriendsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const loaderRef = useRef(null);
  const navigate = useNavigate();

  const API_BASE_URL = 'http://151.247.196.66:5001';

  useEffect(() => {
    if (currentUser) {
      loadPosts(true);
    }
  }, [currentUser, activeTab]);

  useEffect(() => {
    const loadCurrentUserAvatar = async () => {
      try {
        if (currentUser?.user_id) {
          const response = await fetch(`${API_BASE_URL}/api/users/${currentUser.user_id}/profile`);
          if (response.ok) {
            const userData = await response.json();
            console.log('Данные текущего пользователя:', userData);
            if (userData.avatar_url) {
              setSidebarAvatar(userData.avatar_url);
            }
          } else {
            console.error('Ошибка загрузки профиля текущего пользователя:', response.status);
          }
        }
      } catch (error) {
        console.error('Ошибка загрузки аватарки текущего пользователя:', error);
      }
    };

    loadCurrentUserAvatar();
  }, [currentUser?.user_id, API_BASE_URL]);

  useEffect(() => {
    const loadSidebarCounters = async () => {
      try {
        if (!currentUser?.user_id) {
          setFriendsCount(0);
          setUnreadMessagesCount(0);
          setUnreadNotificationsCount(0);
          return;
        }

        const [friendsRes, chatsRes, notificationsRes] = await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/users/${currentUser.user_id}/friends`),
          fetch(`${API_BASE_URL}/chats/${currentUser.user_id}`),
          fetch(`${API_BASE_URL}/api/users/${currentUser.user_id}/notifications`)
        ]);

        if (friendsRes.status === 'fulfilled' && friendsRes.value.ok) {
          const friends = await friendsRes.value.json();
          setFriendsCount(Array.isArray(friends) ? friends.length : 0);
        } else {
          setFriendsCount(0);
        }

        if (chatsRes.status === 'fulfilled' && chatsRes.value.ok) {
          const chats = await chatsRes.value.json();
          const totalUnread = Array.isArray(chats)
            ? chats.reduce((sum, chat) => sum + (Number(chat?.unread_count) || 0), 0)
            : 0;
          setUnreadMessagesCount(totalUnread);
        } else {
          setUnreadMessagesCount(0);
        }

        if (notificationsRes.status === 'fulfilled' && notificationsRes.value.ok) {
          const notifications = await notificationsRes.value.json();
          const unread = Array.isArray(notifications)
            ? notifications.filter(notification => !notification?.is_read).length
            : 0;
          setUnreadNotificationsCount(unread);
        } else {
          setUnreadNotificationsCount(0);
        }
      } catch (error) {
        console.error('Ошибка загрузки счетчиков бокового меню:', error);
        setFriendsCount(0);
        setUnreadMessagesCount(0);
        setUnreadNotificationsCount(0);
      }
    };

    loadSidebarCounters();
    const intervalId = setInterval(loadSidebarCounters, 30000);

    return () => clearInterval(intervalId);
  }, [currentUser?.user_id, API_BASE_URL]);

  useEffect(() => {
    if (socket) {
      setSocketConnected(socket.connected);

      socket.on('connect', () => {
        setSocketConnected(true);
        // Регистрируем пользователя при подключении
        if (currentUser?.user_id) {
          socket.emit('register_user', currentUser.user_id);
        }
      });

      socket.on('disconnect', () => {
        setSocketConnected(false);
      });

      socket.on('post_liked', handlePostLiked);
      socket.on('post_unliked', handlePostUnliked);
      socket.on('like_error', handleLikeError);
      socket.on('new_post', handleNewPost);
      socket.on('new_comment', handleNewComment);
      
      // Регистрируем пользователя, если уже подключен
      if (socket.connected && currentUser?.user_id) {
        socket.emit('register_user', currentUser.user_id);
      }
      
      return () => {
        socket.off('connect');
        socket.off('disconnect');
        socket.off('post_liked', handlePostLiked);
        socket.off('post_unliked', handlePostUnliked);
        socket.off('like_error', handleLikeError);
        socket.off('new_post', handleNewPost);
        socket.off('new_comment', handleNewComment);
      };
    }
  }, [socket, currentUser?.user_id]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) {
          loadPosts(false);
        }
      },
      { threshold: 0.5 }
    );

    if (loaderRef.current) {
      observer.observe(loaderRef.current);
    }

    return () => observer.disconnect();
  }, [hasMore, loading, activeTab]);

  const loadPosts = async (reset = false) => {
    if (loading) return;
    
    try {
      setLoading(true);
      setError('');
      
      const currentPage = reset ? 1 : page;
      const url = new URL(`${API_BASE_URL}/api/posts`);
      url.searchParams.append('page', currentPage.toString());
      url.searchParams.append('limit', '10');
      url.searchParams.append('tab', activeTab);
      
      if (currentUser && currentUser.user_id) {
        url.searchParams.append('user_id', currentUser.user_id.toString());
      }
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Ошибка загрузки постов: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (Array.isArray(data.posts || data)) {
        const newPosts = data.posts || data;
        if (reset) {
          setPosts(newPosts);
          setPage(2);
        } else {
          setPosts(prev => [...prev, ...newPosts]);
          setPage(prev => prev + 1);
        }
        
        setHasMore(newPosts.length === 10);
      } else {
        setPosts([]);
        setError('Ошибка формата данных');
      }
    } catch (error) {
      console.error('Ошибка загрузки постов:', error);
      setError('Не удалось загрузить посты');
    } finally {
      setLoading(false);
    }
  };

  const normalizeValue = (value) => (typeof value === 'string' ? value.toLowerCase() : '');

  const isFriendsPost = (post) => {
    const privacy = normalizeValue(post?.privacy || post?.visibility || post?.audience);
    return (
      privacy === 'friends' ||
      post?.is_friends_only ||
      post?.friends_only ||
      post?.is_friend_post ||
      post?.author_is_friend ||
      (!post?.is_public && post?.user_id !== currentUser?.user_id)
    );
  };

  const isCommunityPost = (post) => {
    const sourceType = normalizeValue(post?.source_type || post?.post_type || post?.author_type);
    return (
      Boolean(post?.community_id || post?.group_id || post?.community_name || post?.group_name || post?.is_community_post) ||
      sourceType === 'community' ||
      sourceType === 'group'
    );
  };

  const getPopularityScore = (post) => {
    const likes = Number(post?.likes_count || 0);
    const comments = Number(post?.comments_count || 0);
    const shares = Number(post?.shares_count || 0);
    const views = Number(post?.views_count || 0);
    return likes * 3 + comments * 4 + shares * 5 + views;
  };

  const getTabPosts = () => {
    switch (activeTab) {
      case 'friends':
        return posts.filter(isFriendsPost);
      case 'communities':
        return posts.filter(isCommunityPost);
      case 'popular':
        return [...posts].sort((a, b) => getPopularityScore(b) - getPopularityScore(a));
      case 'all':
      default:
        return posts;
    }
  };

  const filteredPosts = getTabPosts().filter((post) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;

    const haystack = [
      post?.title,
      post?.content,
      post?.author_name,
      post?.community_name,
      post?.group_name
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });

  const getEmptyStateDescription = () => {
    if (activeTab === 'friends') return 'Постов от друзей пока нет';
    if (activeTab === 'communities') return 'Постов от сообществ пока нет';
    if (activeTab === 'popular') return 'Пока нет популярных постов';
    return 'Будьте первым, кто поделится новостью!';
  };

  const handlePostLiked = (data) => {
    setPosts(prev => prev.map(post => {
      if (post.post_id === data.post_id) {
        return {
          ...post,
          is_liked: true,
          likes_count: (post.likes_count || 0) + 1,
          liked_users: [...(post.liked_users || []), { user_id: data.user_id }]
        };
      }
      return post;
    }));
  };

  const handlePostUnliked = (data) => {
    setPosts(prev => prev.map(post => {
      if (post.post_id === data.post_id) {
        return {
          ...post,
          is_liked: false,
          likes_count: Math.max(0, (post.likes_count || 1) - 1),
          liked_users: (post.liked_users || []).filter(user => user.user_id !== data.user_id)
        };
      }
      return post;
    }));
  };

  const handleNewPost = (postData) => {
    // Добавляем новый пост в ленту для всех пользователей
    setPosts(prev => {
      // Проверяем, нет ли уже этого поста в ленте
      const existingPost = prev.find(p => p.post_id === postData.post_id);
      if (existingPost) {
        return prev; // Пост уже есть, не добавляем дубликат
      }
      
      return [{
        ...postData,
        is_liked: false,
        likes_count: 0,
        comments_count: 0
      }, ...prev];
    });
  };

  const handleNewComment = (commentData) => {
    setPosts(prev => prev.map(post => {
      if (post.post_id === commentData.post_id) {
        return {
          ...post,
          comments_count: (post.comments_count || 0) + 1
        };
      }
      return post;
    }));
  };

  const handleLikeError = (errorData) => {
    console.error('Like error:', errorData);
    setError(errorData.error || 'Ошибка при лайке');
    loadPosts(true);
  };

  const createPost = async () => {
    console.log('createPost вызвана, newPost:', newPost);
    console.log('currentUser:', currentUser);

    if (!currentUser) {
      setError('Ошибка: пользователь не определен');
      console.error('currentUser не определен');
      return;
    }

    if (!newPost.content.trim()) {
      setError('Введите текст поста');
      return;
    }

    try {
      setError('');
      const formData = new FormData();
      formData.append('user_id', currentUser.user_id.toString());
      formData.append('title', newPost.content.substring(0, 100));
      formData.append('content', newPost.content);
      formData.append('is_public', newPost.privacy === 'public' ? '1' : '0');
      formData.append('category_id', '1');
      
      newPost.images.forEach((image) => {
        formData.append('media', image);
      });

      console.log('Создание поста с данными:', {
        user_id: currentUser.user_id,
        content: newPost.content,
        is_public: newPost.privacy === 'public',
        images: newPost.images.length
      });

      const response = await fetch(`${API_BASE_URL}/api/posts`, {
        method: 'POST',
        body: formData
      });

      console.log('Ответ сервера:', response.status, response.statusText);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Ошибка создания поста');
      }

      const post = await response.json();
      console.log('Пост успешно создан:', post);
      
      const postWithLike = { 
        ...post, 
        is_liked: false, 
        likes_count: 0, 
        comments_count: 0,
        images: post.images || [],
        author_name: currentUser.name,
        author_avatar: currentUser.avatar_url
      };
      
      // Добавляем пост в локальную ленту сразу для создателя
      setPosts(prev => [postWithLike, ...prev]);
      setNewPost({ content: '', images: [], privacy: 'public' });
      setShowCreatePost(false);
      setError('');
      
      // НЕ отправляем через socket, так как сервер сам разошлет всем пользователям
      // Сервер уже отправит новый пост всем активным пользователям через WebSocket
      
    } catch (error) {
      console.error('Ошибка создания поста:', error);
      setError(error.message || 'Не удалось создать пост');
    }
  };

  const handleLike = async (postId) => {
    if (!socket || !socketConnected) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/posts/${postId}/like`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            user_id: currentUser.user_id
          })
        });

        if (response.ok) {
          const result = await response.json();
          setPosts(prev => prev.map(post => {
            if (post.post_id === postId) {
              return {
                ...post,
                is_liked: result.is_liked,
                likes_count: result.likes_count
              };
            }
            return post;
          }));
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Ошибка лайка');
        }
      } catch (error) {
        console.error('Ошибка лайка через REST:', error);
        setError(`Ошибка: ${error.message}`);
        loadPosts(true);
      }
      return;
    }

    try {
      const post = posts.find(p => p.post_id === postId);
      const wasLiked = post?.is_liked || false;
      
      setPosts(prev => prev.map(post => {
        if (post.post_id === postId) {
          return {
            ...post,
            is_liked: !wasLiked,
            likes_count: wasLiked ? 
              Math.max(0, (post.likes_count || 1) - 1) : 
              (post.likes_count || 0) + 1
          };
        }
        return post;
      }));

      socket.emit('like_post', {
        post_id: postId,
        user_id: currentUser.user_id
      });

    } catch (error) {
      console.error('Ошибка отправки лайка через WebSocket:', error);
      setError('Не удалось поставить лайк');
      loadPosts(true);
    }
  };

  const handleImagesChange = (e) => {
    const files = Array.from(e.target.files);
    
    if (files.length === 0) return;

    const totalImages = newPost.images.length + files.length;
    if (totalImages > 10) {
      setError(`Можно загрузить не более 10 изображений. У вас уже ${newPost.images.length}, пытаетесь добавить еще ${files.length}`);
      e.target.value = '';
      return;
    }

    const validFiles = [];
    const errors = [];

    files.forEach(file => {
      if (file.size > 10 * 1024 * 1024) {
        errors.push(`Файл "${file.name}" слишком большой (максимум 10MB)`);
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        errors.push(`Файл "${file.name}" не является изображением`);
        return;
      }
      
      validFiles.push(file);
    });

    if (errors.length > 0) {
      setError(errors.join(', '));
    }

    if (validFiles.length > 0) {
      setNewPost(prev => ({ 
        ...prev, 
        images: [...prev.images, ...validFiles] 
      }));
      setError('');
    }

    e.target.value = '';
  };

  const removeImage = (indexToRemove) => {
    setNewPost(prev => ({
      ...prev,
      images: prev.images.filter((_, index) => index !== indexToRemove)
    }));
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'только что';
    if (diffMins < 60) return `${diffMins} мин назад`;
    if (diffHours < 24) return `${diffHours} ч назад`;
    if (diffDays < 7) return `${diffDays} д назад`;
    
    return date.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const handleProfileClick = () => {
    navigate(`/profile/${currentUser?.user_id}`);
  };

  return (
    <div className="friends-page feed-page">
      {/* Sidebar */}
      <div className="friends-sidebar">
        {currentUser && (
          <div className="sidebar-user-profile" onClick={handleProfileClick} style={{cursor: 'pointer'}}>
            <div className="sidebar-user-avatar">
              {sidebarAvatar ? (
                <img 
                  src={`${API_BASE_URL}${sidebarAvatar}`} 
                  alt={currentUser.name}
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
              ) : (
                <div className="sidebar-avatar-fallback">
                  {currentUser?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
              )}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{currentUser?.name || 'Пользователь'}</div>
              <div className="sidebar-user-status">online</div>
            </div>
          </div>
        )}
        
        <nav className="sidebar-nav-menu">
          <button 
            className={`sidebar-nav-item ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => navigate('/')}
          >
            <FiHome className="sidebar-nav-icon" />
            <span className="sidebar-nav-text">Новости</span>
          </button>
          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/friends')}
          >
            <FiUsers className="sidebar-nav-icon" />
            <span className="sidebar-nav-text">Друзья</span>
            {friendsCount > 0 && <span className="sidebar-nav-badge">{friendsCount}</span>}
          </button>
          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/chats')}
          >
            <FiMessageCircle className="sidebar-nav-icon" />
            <span className="sidebar-nav-text">Сообщения</span>
            {unreadMessagesCount > 0 && <span className="sidebar-nav-badge">{unreadMessagesCount}</span>}
          </button>
          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/notifications')}
          >
            <FiBell className="sidebar-nav-icon" />
            <span className="sidebar-nav-text">Уведомления</span>
            {unreadNotificationsCount > 0 && <span className="sidebar-nav-badge">{unreadNotificationsCount}</span>}
          </button>
          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/gallery')}
          >
            <FiImage className="sidebar-nav-icon" />
            <span className="sidebar-nav-text">Фотографии</span>
          </button>
          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/videos')}
          >
            <FiVideo className="sidebar-nav-icon" />
            <span className="sidebar-nav-text">Видео</span>
          </button>
          <button 
            className="sidebar-nav-item"
            onClick={() => navigate('/bookmarks')}
          >
            <FiBookmark className="sidebar-nav-icon" />
            <span className="sidebar-nav-text">Закладки</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button className="sidebar-settings-btn">
            <FiMoreVertical className="sidebar-settings-icon" />
            <span>Еще</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="vk-main-content">
        {/* Header */}
        <header className="vk-header">
          <div className="vk-search">
            <FiSearch className="vk-search-icon" />
            <input 
              type="text" 
              placeholder="Поиск по новостям, людям, сообществам..."
              className="vk-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="vk-header-actions">
            <button className="vk-create-post-btn" onClick={() => setShowCreatePost(true)}>
              <FiSend className="vk-create-post-icon" />
              Создать запись
            </button>
            
            <div className="vk-notifications">
              <FiBell className="vk-notifications-icon" />
              {unreadNotificationsCount > 0 && (
                <span className="vk-notifications-badge">{unreadNotificationsCount}</span>
              )}
            </div>
          </div>
        </header>

        {/* Tabs */}
        <div className="vk-tabs">
          <button 
            className={`vk-tab ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Все
          </button>
          <button 
            className={`vk-tab ${activeTab === 'friends' ? 'active' : ''}`}
            onClick={() => setActiveTab('friends')}
          >
            Друзья
          </button>
          <button 
            className={`vk-tab ${activeTab === 'communities' ? 'active' : ''}`}
            onClick={() => setActiveTab('communities')}
          >
            Сообщества
          </button>
          <button 
            className={`vk-tab ${activeTab === 'popular' ? 'active' : ''}`}
            onClick={() => setActiveTab('popular')}
          >
            Популярное
          </button>
        </div>

        {/* Create Post Button */}
        <div className="vk-create-post-prompt">
          <div className="vk-create-post-author">
            <div className="vk-create-post-avatar">
              {currentUser?.avatar_url ? (
                <img src={`${API_BASE_URL}${currentUser.avatar_url}`} alt={currentUser.name} />
              ) : (
                <div className="vk-avatar-fallback">
                  {currentUser?.name?.charAt(0)?.toUpperCase() || 'U'}
                </div>
              )}
            </div>
            <input 
              type="text" 
              placeholder={`Что у Вас нового, ${currentUser?.name?.split(' ')[0] || 'друг'}?`}
              className="vk-create-post-input"
              onClick={() => setShowCreatePost(true)}
              readOnly
            />
          </div>
          
          <div className="vk-create-post-actions">
            <button className="vk-media-btn">
              <FiImage className="vk-media-icon" />
              <span>Фото/Видео</span>
            </button>
            <button className="vk-media-btn">
              <FiSmile className="vk-media-icon" />
              <span>Чувства</span>
            </button>
            <button className="vk-media-btn">
              <FiMapPin className="vk-media-icon" />
              <span>Место</span>
            </button>
          </div>
        </div>

        {/* Posts */}
        <div className="vk-posts-container">
          {loading && filteredPosts.length === 0 ? (
            <div className="vk-loading">
              <div className="vk-spinner"></div>
              <p>Загружаем новости...</p>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="vk-empty-state">
              <div className="vk-empty-icon">📰</div>
              <h3>Новостей пока нет</h3>
              <p>{getEmptyStateDescription()}</p>
              <button 
                className="vk-primary-btn"
                onClick={() => setShowCreatePost(true)}
              >
                Написать первым
              </button>
            </div>
          ) : (
            <>
              {filteredPosts.map((post, index) => (
                <PostItem 
                  key={post.post_id} 
                  post={post} 
                  currentUser={currentUser}
                  onLike={handleLike}
                  formatDate={formatDate}
                  socketConnected={socketConnected}
                  API_BASE_URL={API_BASE_URL}
                  index={index}
                />
              ))}
              
              {hasMore && (
                <div ref={loaderRef} className="vk-infinite-loader">
                  <div className="vk-loader-dots">
                    <div className="vk-dot"></div>
                    <div className="vk-dot"></div>
                    <div className="vk-dot"></div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Sidebar - Recommendations */}
        <div className="vk-right-sidebar">
          <div className="vk-recommendations">
            <h3 className="vk-sidebar-title">Рекомендации</h3>
            
            <div className="vk-friend-suggestions">
              <div className="vk-friend-card">
                <div className="vk-friend-avatar">АБ</div>
                <div className="vk-friend-info">
                  <div className="vk-friend-name">Алексей Борисов</div>
                  <div className="vk-friend-mutual">12 общих друзей</div>
                  <button className="vk-add-friend-btn">Добавить</button>
                </div>
              </div>
              
              <div className="vk-friend-card">
                <div className="vk-friend-avatar">МК</div>
                <div className="vk-friend-info">
                  <div className="vk-friend-name">Мария Кузнецова</div>
                  <div className="vk-friend-mutual">8 общих друзей</div>
                  <button className="vk-add-friend-btn">Добавить</button>
                </div>
              </div>
            </div>

            <div className="vk-birthdays">
              <h4 className="vk-birthdays-title">Дни рождения</h4>
              <div className="vk-birthday-item">
                <div className="vk-birthday-avatar">ИП</div>
                <div className="vk-birthday-info">
                  <div className="vk-birthday-name">Иван Петров</div>
                  <div className="vk-birthday-age">Сегодня 25 лет</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create Post Modal */}
      {showCreatePost && (
        <div className="vk-modal-overlay vk-feed-create-modal-overlay">
          <div className="vk-modal vk-feed-create-modal">
            <div className="vk-modal-header">
              <h3>Создание записи</h3>
              <button 
                className="vk-modal-close"
                onClick={() => {
                  setShowCreatePost(false);
                  setNewPost({ content: '', images: [], privacy: 'public' });
                  setError('');
                }}
              >
                ×
              </button>
            </div>
            
            <div className="vk-modal-content vk-feed-create-modal-content">
              <div className="vk-modal-author">
                <div className="vk-modal-avatar">
                  {currentUser?.avatar_url ? (
                    <img src={`${API_BASE_URL}${currentUser.avatar_url}`} alt={currentUser.name} />
                  ) : (
                    <div className="vk-avatar-fallback">
                      {currentUser?.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                  )}
                </div>
                <div className="vk-modal-user-info">
                  <div className="vk-modal-user-name">{currentUser?.name}</div>
                  <select 
                    className="vk-privacy-select"
                    value={newPost.privacy}
                    onChange={(e) => setNewPost({...newPost, privacy: e.target.value})}
                  >
                    <option value="public">🌍 Публичная запись</option>
                    <option value="friends">👥 Только друзья</option>
                    <option value="private">🔒 Только я</option>
                  </select>
                </div>
              </div>
              
              <textarea
                value={newPost.content}
                onChange={(e) => setNewPost({...newPost, content: e.target.value})}
                placeholder="Что у Вас нового?"
                className="vk-post-textarea"
                rows="4"
              />
              
              {newPost.images.length > 0 && (
                <div className="vk-attachment-preview">
                  {newPost.images.map((image, index) => (
                    <div key={index} className="vk-attachment-item">
                      <img src={URL.createObjectURL(image)} alt={`Приложение ${index + 1}`} />
                      <button 
                        className="vk-remove-attachment"
                        onClick={() => removeImage(index)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              
              <div className="vk-attachment-options">
                <label className="vk-attachment-option">
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={handleImagesChange}
                    disabled={newPost.images.length >= 10}
                  />
                  <FiImage className="vk-attachment-icon" />
                  <span>Фото/Видео</span>
                </label>
                
                <button className="vk-attachment-option">
                  <FiMapPin className="vk-attachment-icon" />
                  <span>Место</span>
                </button>
                
                <button className="vk-attachment-option">
                  <FiSmile className="vk-attachment-icon" />
                  <span>Чувства</span>
                </button>
                
                <button className="vk-attachment-option">
                  <FiCalendar className="vk-attachment-icon" />
                  <span>Событие</span>
                </button>
              </div>
            </div>
            
            <div className="vk-modal-footer">
              <button 
                className="vk-secondary-btn"
                onClick={() => {
                  setShowCreatePost(false);
                  setNewPost({ content: '', images: [], privacy: 'public' });
                  setError('');
                }}
              >
                Отмена
              </button>
              <button 
                className="vk-primary-btn"
                onClick={createPost}
                disabled={!newPost.content.trim()}
              >
                Опубликовать
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const PostItem = ({ post, currentUser, onLike, formatDate, socketConnected, API_BASE_URL, index }) => {
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [authorAvatar, setAuthorAvatar] = useState(null);
  const [expandedImage, setExpandedImage] = useState(null);
  const [isLiked, setIsLiked] = useState(post.is_liked || false);
  const [likesCount, setLikesCount] = useState(post.likes_count || 0);
  const [showOptions, setShowOptions] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(post.is_bookmarked || false);
  const [viewsCount, setViewsCount] = useState(Number(post.views_count) || 0);
  const postRef = useRef(null);
  const hasTrackedViewRef = useRef(false);

  useEffect(() => {
    setViewsCount(Number(post.views_count) || 0);
    hasTrackedViewRef.current = false;
  }, [post.post_id, post.views_count]);

  useEffect(() => {
    if (!currentUser?.user_id || !post?.post_id || !postRef.current) return;

    const trackPostView = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/posts/${post.post_id}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_id: currentUser.user_id })
        });

        if (!res.ok) return;
        const data = await res.json();
        const nextViews = Number(data.views_count);
        if (Number.isFinite(nextViews)) {
          setViewsCount(nextViews);
        }
      } catch (error) {
        console.error('Ошибка фиксации просмотра поста:', error);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || hasTrackedViewRef.current) return;

        hasTrackedViewRef.current = true;
        trackPostView();
      },
      { threshold: 0.6 }
    );

    observer.observe(postRef.current);
    return () => observer.disconnect();
  }, [API_BASE_URL, currentUser?.user_id, post?.post_id]);

  useEffect(() => {
    const loadAuthorAvatar = async () => {
      try {
        if (post.user_id) {
          const response = await fetch(`${API_BASE_URL}/api/users/${post.user_id}/profile`);
          if (response.ok) {
            const userData = await response.json();
            console.log('Данные профиля автора:', userData);
            if (userData.avatar_url) {
              setAuthorAvatar(userData.avatar_url);
            }
          } else {
            console.error('Ошибка загрузки профиля автора:', response.status);
          }
        }
      } catch (error) {
        console.error('Ошибка загрузки аватарки автора:', error);
      }
    };

    loadAuthorAvatar();
  }, [post.user_id, API_BASE_URL]);

  const loadComments = async () => {
    if (comments.length > 0 && showComments) {
      setShowComments(false);
      setTimeout(() => setComments([]), 300);
      return;
    }

    try {
      setLoadingComments(true);
      
      const response = await fetch(
        `${API_BASE_URL}/api/posts/${post.post_id}/comments?user_id=${currentUser.user_id}`
      );
      
      if (!response.ok) {
        throw new Error('Ошибка загрузки комментариев');
      }
      
      const data = await response.json();
      setComments(Array.isArray(data) ? data : []);
      setTimeout(() => setShowComments(true), 10);
    } catch (error) {
      console.error('Ошибка загрузки комментариев:', error);
    } finally {
      setLoadingComments(false);
    }
  };

  const addComment = async () => {
    if (!newComment.trim()) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/posts/${post.post_id}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: currentUser.user_id,
          content: newComment
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Ошибка добавления комментария');
      }

      const addedComment = await response.json();
      
      setComments(prev => [...prev, addedComment]);
      setNewComment('');
      post.comments_count = (post.comments_count || 0) + 1;
      
    } catch (error) {
      console.error('Ошибка добавления комментария:', error);
      alert('Не удалось добавить комментарий: ' + error.message);
    }
  };

  const handleCommentKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      addComment();
    }
  };

  const handleLike = () => {
    setIsLiked(!isLiked);
    setLikesCount(isLiked ? likesCount - 1 : likesCount + 1);
    onLike(post.post_id);
  };

  const renderPostImages = () => {
    if (!post.image_url && !post.images) return null;

    let images = [];
    
    if (post.images && Array.isArray(post.images)) {
      images = post.images;
    } else if (post.image_url) {
      images = [post.image_url];
    }

    if (images.length === 0) return null;

    const getGridClass = (count) => {
      if (count === 1) return 'single-image';
      if (count === 2) return 'two-images';
      if (count === 3) return 'three-images';
      return 'four-images';
    };

    return (
      <div className={`vk-post-images ${getGridClass(images.length)}`}>
        {images.map((imageUrl, index) => (
          <div 
            key={index} 
            className="vk-post-image-item"
            onClick={() => setExpandedImage(imageUrl)}
          >
            <img 
              src={`${API_BASE_URL}${imageUrl}`} 
              alt={`Изображение ${index + 1}`} 
              className="vk-post-image"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
            {images.length > 4 && index === 3 && (
              <div className="vk-images-overlay">
                +{images.length - 4}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <>
      {expandedImage && (
        <div className="vk-image-modal" onClick={() => setExpandedImage(null)}>
          <img 
            src={`${API_BASE_URL}${expandedImage}`} 
            alt="Expanded" 
            className="vk-expanded-image"
            onClick={(e) => e.stopPropagation()}
          />
          <button className="vk-close-image-modal" onClick={() => setExpandedImage(null)}>
            ×
          </button>
        </div>
      )}

      <div className="vk-post" ref={postRef}>
        {/* Post Header */}
        <div className="vk-post-header">
          <div className="vk-post-author">
            <div className="vk-post-avatar">
              {authorAvatar ? (
                <img 
                  src={`${API_BASE_URL}${authorAvatar}`} 
                  alt="Avatar"
                  className="vk-avatar-image"
                  onError={(e) => {
                    console.error('Ошибка загрузки аватарки поста:', authorAvatar);
                    e.target.style.display = 'none';
                  }}
                />
              ) : (
                <div className="vk-avatar-fallback">
                  {post.author_name?.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
            </div>
            <div className="vk-post-author-info">
              <div className="vk-post-author-name">{post.author_name || 'Пользователь'}</div>
              <div className="vk-post-meta">
                <span className="vk-post-time">{formatDate(post.created_at)}</span>
                {post.is_public && <span className="vk-post-privacy">🌍</span>}
              </div>
            </div>
          </div>
          
          <div className="vk-post-options">
            <button 
              className="vk-options-btn"
              onClick={() => setShowOptions(!showOptions)}
            >
              <FiMoreHorizontal />
            </button>
            
            {showOptions && (
              <div className="vk-options-dropdown">
                <button className="vk-option-item">Скопировать ссылку</button>
                <button className="vk-option-item">Пожаловаться</button>
                <button className="vk-option-item">Скрыть</button>
              </div>
            )}
          </div>
        </div>

        {/* Post Content */}
        <div className="vk-post-content">
          <p className="vk-post-text">{post.content}</p>
          {renderPostImages()}
        </div>

        {/* Post Stats */}
        <div className="vk-post-stats">
          <div className="vk-stat">
            <AiFillHeart className="vk-stat-icon" />
            <span className="vk-stat-count">{likesCount}</span>
          </div>
          <div className="vk-stat">
            <AiOutlineComment className="vk-stat-icon" />
            <span className="vk-stat-count">{post.comments_count || 0}</span>
          </div>
          <div className="vk-stat">
            <AiOutlineEye className="vk-stat-icon" />
            <span className="vk-stat-count">{viewsCount}</span>
          </div>
          <div className="vk-stat">
            <FiRepeat className="vk-stat-icon" />
            <span className="vk-stat-count">{post.shares_count || 0}</span>
          </div>
        </div>

        {/* Post Actions */}
        <div className="vk-post-actions">
          <button 
            className={`vk-action-btn ${isLiked ? 'vk-action-liked' : ''}`}
            onClick={handleLike}
          >
            {isLiked ? (
              <AiFillHeart className="vk-action-icon" />
            ) : (
              <AiOutlineHeart className="vk-action-icon" />
            )}
            <span className="vk-action-text">Нравится</span>
          </button>
          
          <button 
            className="vk-action-btn"
            onClick={loadComments}
            disabled={loadingComments}
          >
            <AiOutlineComment className="vk-action-icon" />
            <span className="vk-action-text">
              {loadingComments ? 'Загрузка...' : 'Комментировать'}
            </span>
          </button>
          
          <button className="vk-action-btn">
            <AiOutlineShareAlt className="vk-action-icon" />
            <span className="vk-action-text">Поделиться</span>
          </button>

          <button
            className={`vk-action-btn ${isBookmarked ? 'vk-action-bookmarked' : ''}`}
            onClick={async () => {
              if (!currentUser?.user_id) return;
              try {
                const res = await fetch(`${API_BASE_URL}/api/bookmarks`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ user_id: currentUser.user_id, post_id: post.post_id }),
                });
                if (res.ok) {
                  const data = await res.json();
                  setIsBookmarked(data.is_bookmarked);
                }
              } catch (e) {
                console.error('Bookmark error:', e);
              }
            }}
          >
            {isBookmarked ? (
              <FiBookmark className="vk-action-icon" style={{ fill: 'currentColor' }} />
            ) : (
              <FiBookmark className="vk-action-icon" />
            )}
            <span className="vk-action-text">{isBookmarked ? 'В избранном' : 'В избранное'}</span>
          </button>
        </div>

        {/* Comments Section */}
        {showComments && (
          <div className="vk-comments-section">
            {/* Add Comment */}
            <div className="vk-add-comment">
              <div className="vk-comment-avatar">
                {currentUser?.name?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="vk-comment-input-wrapper">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyPress={handleCommentKeyPress}
                  placeholder="Напишите комментарий..."
                  className="vk-comment-input"
                />
                <button 
                  onClick={addComment}
                  disabled={!newComment.trim()}
                  className="vk-comment-submit-btn"
                >
                  <FiSend />
                </button>
              </div>
            </div>

            {/* Comments List */}
            <div className="vk-comments-list">
              {comments.length === 0 ? (
                <div className="vk-no-comments">
                  <p>Комментариев пока нет</p>
                  <p className="vk-hint">Будьте первым, кто оставит комментарий!</p>
                </div>
              ) : (
                comments.map(comment => (
                  <div key={comment.comment_id} className="vk-comment">
                    <div className="vk-comment-avatar">
                      {comment.user_name?.charAt(0).toUpperCase()}
                    </div>
                    <div className="vk-comment-content">
                      <div className="vk-comment-header">
                        <span className="vk-comment-author">{comment.user_name}</span>
                        <span className="vk-comment-time">{formatDate(comment.created_at)}</span>
                      </div>
                      <p className="vk-comment-text">{comment.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Feed;