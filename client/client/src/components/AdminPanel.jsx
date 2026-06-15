// AdminPanel.js - полная версия со скроллингом
import React, { useState, useEffect } from 'react';
import {
  FiActivity,
  FiArrowLeft,
  FiBarChart2,
  FiCheckCircle,
  FiFileText,
  FiRefreshCw,
  FiShield,
  FiSlash,
  FiTrash2,
  FiUsers
} from 'react-icons/fi';
import './AdminPanel.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://151.247.196.66:5001';

const AdminPanel = ({ currentUser, onBack }) => {
  const [activeTab, setActiveTab] = useState(() => currentUser?.role === 'moderator' ? 'posts' : 'users');
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [statistics, setStatistics] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isAdmin = currentUser?.role === 'admin';
  const isModerator = currentUser?.role === 'moderator';
  const isStaff = isAdmin || isModerator;

  const roleLabels = {
    admin: 'Администратор',
    moderator: 'Модератор',
    user: 'Пользователь'
  };

  const adminFetch = (url, options = {}) => {
    const headers = {
      'Content-Type': 'application/json',
      'x-user-id': String(currentUser?.user_id || ''),
      ...(options.headers || {})
    };

    return fetch(`${API_BASE_URL}${url}`, {
      ...options,
      headers
    });
  };

  useEffect(() => {
    if (!currentUser || !isStaff) {
      setError('Доступ запрещён. Требуется роль администратора или модератора.');
      setLoading(false);
      return;
    }

    if (!isAdmin && activeTab === 'users') {
      setActiveTab('posts');
      return;
    }

    loadData();
  }, [activeTab, currentUser, isAdmin, isStaff]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      
      console.log(`Загрузка данных для вкладки: ${activeTab}`);
      
      switch (activeTab) {
        case 'users': {
          if (!isAdmin) {
            setActiveTab('posts');
            break;
          }

          const usersResponse = await adminFetch('/admin/users');
          if (!usersResponse.ok) {
            const errorData = await usersResponse.json().catch(() => ({ error: 'Unknown error' }));
            throw new Error(`Ошибка загрузки пользователей: ${usersResponse.status} - ${errorData.error}`);
          }
          const usersData = await usersResponse.json();
          console.log('Загружены пользователи:', usersData.length);
          setUsers(usersData);
          break;
        }
          
        case 'posts': {
          const postsResponse = await adminFetch('/admin/posts-simple');
          if (!postsResponse.ok) {
            const fallbackResponse = await adminFetch('/admin/posts?limit=100');
            if (!fallbackResponse.ok) {
              const errorData = await fallbackResponse.json().catch(() => ({ error: 'Unknown error' }));
              throw new Error(`Ошибка загрузки постов: ${fallbackResponse.status} - ${errorData.error}`);
            }
            const fallbackData = await fallbackResponse.json();
            console.log('Загружены посты через fallback:', fallbackData.length);
            setPosts(Array.isArray(fallbackData) ? fallbackData : []);
          } else {
            const postsData = await postsResponse.json();
            console.log('Загружены посты через simplified:', postsData.length);
            setPosts(Array.isArray(postsData) ? postsData : []);
          }
          break;
        }
          
        case 'statistics': {
          const statsResponse = await adminFetch('/admin/statistics');
          if (!statsResponse.ok) {
            const errorData = await statsResponse.json().catch(() => ({ error: 'Unknown error' }));
            throw new Error(`Ошибка загрузки статистики: ${statsResponse.status} - ${errorData.error}`);
          }
          const statsData = await statsResponse.json();
          console.log('Загружена статистика:', statsData);
          setStatistics(statsData);
          break;
        }
          
        default:
          break;
      }
    } catch (error) {
      console.error('Ошибка загрузки данных:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Вы уверены, что хотите удалить этого пользователя?')) {
      return;
    }

    try {
      const response = await adminFetch(`/admin/users/${userId}?current_user_id=${currentUser.user_id}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || `HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (result.success) {
        setUsers(users.filter(user => user.user_id !== userId));
        alert('Пользователь успешно удален');
      } else {
        alert(`Ошибка при удалении пользователя: ${result.error}`);
      }
    } catch (error) {
      console.error('Ошибка удаления пользователя:', error);
      alert(`Ошибка при удалении пользователя: ${error.message}`);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Вы уверены, что хотите удалить этот пост?')) {
      return;
    }

    try {
      const response = await adminFetch(`/admin/posts/${postId}`, {
        method: 'DELETE'
      });

      const result = await response.json();

      if (response.ok) {
        setPosts(posts.filter(post => post.post_id !== postId));
        alert('Пост успешно удален');
      } else {
        alert(`Ошибка при удалении поста: ${result.error}`);
      }
    } catch (error) {
      console.error('Ошибка удаления поста:', error);
      alert('Ошибка при удалении поста');
    }
  };

  const handleToggleUserStatus = async (userId, currentStatus) => {
    try {
      const response = await adminFetch(`/admin/users/${userId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !currentStatus }),
      });

      const result = await response.json();

      if (response.ok) {
        setUsers(users.map(user => 
          user.user_id === userId 
            ? { ...user, is_active: !currentStatus }
            : user
        ));
        alert('Статус пользователя обновлен');
      } else {
        alert(`Ошибка при обновлении статуса: ${result.error}`);
      }
    } catch (error) {
      console.error('Ошибка обновления статуса:', error);
      alert('Ошибка при обновлении статуса пользователя');
    }
  };

  const handleChangeUserRole = async (userId, nextRole) => {
    try {
      const response = await adminFetch(`/admin/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role: nextRole }),
      });

      const result = await response.json();

      if (response.ok) {
        setUsers(users.map(user =>
          user.user_id === userId
            ? { ...user, role: nextRole }
            : user
        ));
      } else {
        alert(`Ошибка при обновлении роли: ${result.error}`);
      }
    } catch (changeRoleError) {
      console.error('Ошибка обновления роли:', changeRoleError);
      alert('Ошибка при обновлении роли пользователя');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Не указано';
    try {
      return new Date(dateString).toLocaleString('ru-RU');
    } catch {
      return 'Неверная дата';
    }
  };

  const renderUsersTab = () => (
    <div className="admin-section">
      <div className="admin-section-heading">
        <div>
          <h3>Пользователи</h3>
          <p>Блокировка, роли и базовая информация аккаунтов</p>
        </div>
        <span className="admin-section-count">{users.length}</span>
      </div>
      {users.length === 0 ? (
        <div className="empty-state">
          <p>Пользователи не найдены</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Имя</th>
                <th>Email</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Дата регистрации</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.user_id}>
                  <td>
                    <div className="user-info">
                      <div className="user-name">{user.name || 'Не указано'}</div>
                      {user.nick && <div className="user-nick">@{user.nick}</div>}
                    </div>
                  </td>
                  <td>{user.email}</td>
                  <td>
                    {user.user_id !== currentUser.user_id ? (
                      <select
                        className="role-select"
                        value={user.role || 'user'}
                        onChange={(event) => handleChangeUserRole(user.user_id, event.target.value)}
                      >
                        <option value="user">Пользователь</option>
                        <option value="moderator">Модератор</option>
                        <option value="admin">Администратор</option>
                      </select>
                    ) : (
                      <span className={`role-badge ${user.role || 'user'}`}>
                        {roleLabels[user.role] || 'Пользователь'}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`status-badge ${user.is_active ? 'active' : 'inactive'}`}>
                      {user.is_active ? 'Активен' : 'Заблокирован'}
                    </span>
                  </td>
                  <td>{formatDate(user.created_at)}</td>
                  <td className="actions">
                    {user.user_id !== currentUser.user_id && (
                      <>
                        <button
                          onClick={() => handleToggleUserStatus(user.user_id, user.is_active)}
                          className={`btn ${user.is_active ? 'btn-warning' : 'btn-success'}`}
                        >
                          {user.is_active ? <FiSlash /> : <FiCheckCircle />}
                          {user.is_active ? 'Блок' : 'Вернуть'}
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.user_id)}
                          className="btn-danger"
                        >
                          <FiTrash2 />
                          Удалить
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderPostsTab = () => (
    <div className="admin-section">
      <div className="admin-section-heading">
        <div>
          <h3>{isModerator ? 'Модерация постов' : 'Посты'}</h3>
          <p>Просмотр публикаций и удаление нарушающих записей</p>
        </div>
        <span className="admin-section-count">{posts.length}</span>
      </div>
      {posts.length === 0 ? (
        <div className="empty-state">
          <p>Посты не найдены</p>
          <button onClick={loadData} className="btn-refresh">
            Попробовать снова
          </button>
        </div>
      ) : (
        <div className="table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Заголовок</th>
                <th>Автор</th>
                <th>Лайки</th>
                <th>Комментарии</th>
                <th>Дата создания</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {posts.map(post => (
                <tr key={post.post_id}>
                  <td>{post.post_id}</td>
                  <td className="post-title">{post.title || 'Без заголовка'}</td>
                  <td>
                    <div className="author-info">
                      <div>{post.author_name || 'Неизвестно'}</div>
                      <div className="author-email">{post.author_email}</div>
                    </div>
                  </td>
                  <td>{post.likes_count || 0}</td>
                  <td>{post.comments_count || 0}</td>
                  <td>{formatDate(post.created_at)}</td>
                  <td className="actions">
                    <button
                      onClick={() => handleDeletePost(post.post_id)}
                      className="btn-danger"
                    >
                      <FiTrash2 />
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderStatisticsTab = () => (
    <div className="admin-section">
      <div className="admin-section-heading">
        <div>
          <h3>Статистика</h3>
          <p>Короткий обзор активности сайта</p>
        </div>
      </div>
      <div className="stats-grid">
        <div className="stat-card">
          <FiUsers className="stat-card-icon" />
          <h4>Всего пользователей</h4>
          <div className="stat-number">{statistics.totalUsers || 0}</div>
        </div>
        <div className="stat-card">
          <FiFileText className="stat-card-icon" />
          <h4>Всего постов</h4>
          <div className="stat-number">{statistics.totalPosts || 0}</div>
        </div>
        <div className="stat-card">
          <FiActivity className="stat-card-icon" />
          <h4>Активных чатов</h4>
          <div className="stat-number">{statistics.activeChats || 0}</div>
        </div>
        <div className="stat-card">
          <FiCheckCircle className="stat-card-icon" />
          <h4>Онлайн пользователей</h4>
          <div className="stat-number">{statistics.onlineUsers || 0}</div>
        </div>
        <div className="stat-card">
          <FiUsers className="stat-card-icon" />
          <h4>Новых пользователей (неделя)</h4>
          <div className="stat-number">{statistics.newUsers || 0}</div>
        </div>
        <div className="stat-card">
          <FiFileText className="stat-card-icon" />
          <h4>Новых постов (неделя)</h4>
          <div className="stat-number">{statistics.newPosts || 0}</div>
        </div>
      </div>
      
      <div className="recent-activity">
        <h4>Последние действия</h4>
        {statistics.recentActivity && statistics.recentActivity.length > 0 ? (
          <ul className="activity-list">
            {statistics.recentActivity.map((activity, index) => (
              <li key={index} className="activity-item">
                <span className={`activity-type ${activity.type}`}>
                  {activity.type}
                </span>
                <span className="activity-details">{activity.details}</span>
                <span className="activity-time">{formatDate(activity.timestamp)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>Нет данных о последних действиях</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <div className="admin-title-block">
          <div className="admin-title-icon">
            <FiShield />
          </div>
          <div>
            <h2>{isModerator ? 'Панель модератора' : 'Панель администратора'}</h2>
            <p>{isModerator ? 'Контроль публикаций и активности' : 'Управление пользователями, постами и ролями'}</p>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" onClick={loadData} className="btn-refresh" disabled={loading}>
            <FiRefreshCw />
            {loading ? 'Загрузка...' : 'Обновить'}
          </button>
          <button type="button" onClick={() => onBack ? onBack() : window.history.back()} className="btn-back">
            <FiArrowLeft />
            Назад
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>×</button>
        </div>
      )}

      <div className="admin-tabs">
        {isAdmin && (
          <button
            type="button"
            className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <FiUsers />
            Пользователи
          </button>
        )}
        <button
          type="button"
          className={`tab-btn ${activeTab === 'posts' ? 'active' : ''}`}
          onClick={() => setActiveTab('posts')}
        >
          <FiFileText />
          Посты
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'statistics' ? 'active' : ''}`}
          onClick={() => setActiveTab('statistics')}
        >
          <FiBarChart2 />
          Статистика
        </button>
      </div>

      <div className="admin-content">
        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
            Загрузка данных...
          </div>
        ) : (
          <>
            {activeTab === 'users' && renderUsersTab()}
            {activeTab === 'posts' && renderPostsTab()}
            {activeTab === 'statistics' && renderStatisticsTab()}
          </>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;
