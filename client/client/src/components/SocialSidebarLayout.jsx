import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiHome,
  FiUsers,
  FiMessageCircle,
  FiBell,
  FiImage,
  FiVideo,
  FiBookmark,
  FiMoreVertical
} from 'react-icons/fi';
import useSidebarCounts from './useSidebarCounts';
import './Friends.css';
import './SocialSidebarLayout.css';

const API_BASE_URL = 'http://151.247.196.66:5001';

const SocialSidebarLayout = ({ currentUser, activeItem, children }) => {
  const navigate = useNavigate();
  const currentUserId = currentUser?.user_id;
  const { friendsCount, unreadMessagesCount, unreadNotificationsCount } = useSidebarCounts(currentUserId);

  const avatarSrc = currentUser?.avatar_url
    ? `${API_BASE_URL}${currentUser.avatar_url}`
    : '';

  return (
    <div className="friends-page social-layout-scope">
      <aside className="friends-sidebar">
        <div className="sidebar-user-profile" onClick={() => navigate('/profile')} style={{ cursor: 'pointer' }}>
          <div className="sidebar-user-avatar">
            {avatarSrc ? (
              <img src={avatarSrc} alt={currentUser?.name || 'Пользователь'} />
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

        <nav className="sidebar-nav-menu">
          <button className={`sidebar-nav-item ${activeItem === 'feed' ? 'active' : ''}`} onClick={() => navigate('/')}>
            <FiHome className="sidebar-nav-icon" />
            <span>Новости</span>
          </button>
          <button className={`sidebar-nav-item ${activeItem === 'friends' ? 'active' : ''}`} onClick={() => navigate('/friends')}>
            <FiUsers className="sidebar-nav-icon" />
            <span>Друзья</span>
            {friendsCount > 0 && <span className="sidebar-nav-badge">{friendsCount}</span>}
          </button>
          <button className={`sidebar-nav-item ${activeItem === 'chats' ? 'active' : ''}`} onClick={() => navigate('/chats')}>
            <FiMessageCircle className="sidebar-nav-icon" />
            <span>Сообщения</span>
            {unreadMessagesCount > 0 && <span className="sidebar-nav-badge">{unreadMessagesCount}</span>}
          </button>
          <button className={`sidebar-nav-item ${activeItem === 'notifications' ? 'active' : ''}`} onClick={() => navigate('/notifications')}>
            <FiBell className="sidebar-nav-icon" />
            <span>Уведомления</span>
            {unreadNotificationsCount > 0 && <span className="sidebar-nav-badge alert">{unreadNotificationsCount}</span>}
          </button>
          <button className={`sidebar-nav-item ${activeItem === 'gallery' ? 'active' : ''}`} onClick={() => navigate('/gallery')}>
            <FiImage className="sidebar-nav-icon" />
            <span>Фотографии</span>
          </button>
          <button className={`sidebar-nav-item ${activeItem === 'videos' ? 'active' : ''}`} onClick={() => navigate('/videos')}>
            <FiVideo className="sidebar-nav-icon" />
            <span>Видео</span>
          </button>
          <button className={`sidebar-nav-item ${activeItem === 'bookmarks' ? 'active' : ''}`} onClick={() => navigate('/bookmarks')}>
            <FiBookmark className="sidebar-nav-icon" />
            <span>Закладки</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button className="sidebar-settings-btn" type="button">
            <FiMoreVertical className="sidebar-settings-icon" />
            <span>Еще</span>
          </button>
        </div>
      </aside>

      <div className="friends-main">{children}</div>
    </div>
  );
};

export default SocialSidebarLayout;
