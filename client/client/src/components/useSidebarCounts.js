import { useEffect, useState } from 'react';

const API_BASE_URL = 'http://151.247.196.66:5001';

export default function useSidebarCounts(userId) {
  const [friendsCount, setFriendsCount] = useState(0);
  const [friendRequestsCount, setFriendRequestsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  useEffect(() => {
    const loadSidebarCounts = async () => {
      try {
        if (!userId) {
          setFriendsCount(0);
          setFriendRequestsCount(0);
          setUnreadMessagesCount(0);
          setUnreadNotificationsCount(0);
          return;
        }

        const [friendsRes, friendRequestsRes, chatsRes, notificationsRes] = await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/users/${userId}/friends`),
          fetch(`${API_BASE_URL}/api/users/${userId}/friend-requests`),
          fetch(`${API_BASE_URL}/chats/${userId}`),
          fetch(`${API_BASE_URL}/api/users/${userId}/notifications?unread_only=true`)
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

        if (friendRequestsRes.status === 'fulfilled' && friendRequestsRes.value.ok) {
          const friendRequests = await friendRequestsRes.value.json();
          setFriendRequestsCount(Array.isArray(friendRequests) ? friendRequests.length : 0);
        } else {
          setFriendRequestsCount(0);
        }

        if (notificationsRes.status === 'fulfilled' && notificationsRes.value.ok) {
          const notifications = await notificationsRes.value.json();
          const unread = Array.isArray(notifications)
            ? notifications.filter(notification => !Boolean(Number(notification?.is_read))).length
            : 0;
          setUnreadNotificationsCount(unread);
        } else {
          setUnreadNotificationsCount(0);
        }
      } catch (error) {
        console.error('Ошибка загрузки счетчиков бокового меню:', error);
        setFriendsCount(0);
        setFriendRequestsCount(0);
        setUnreadMessagesCount(0);
        setUnreadNotificationsCount(0);
      }
    };

    loadSidebarCounts();
    const intervalId = setInterval(loadSidebarCounts, 30000);

    return () => clearInterval(intervalId);
  }, [userId]);

  return {
    friendsCount,
    friendRequestsCount,
    unreadMessagesCount,
    unreadNotificationsCount
  };
}