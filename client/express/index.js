        const express = require('express');
        
        const http = require('http');
        const socketIo = require('socket.io');
        const dotenv = require('dotenv');
        const db = require('./db');
        const path = require('path');
        const multer = require('multer');
        const fs = require('fs');
        const bodyParser = require('body-parser');


        dotenv.config();

        const app = express();
        const server = http.createServer(app);

        const STAFF_ROLES = ['admin', 'moderator'];

        const ensureUserRoles = async () => {
          try {
            await db.execute("ALTER TABLE users MODIFY role ENUM('user','moderator','admin') DEFAULT 'user'");
            console.log('✅ User roles support admin, moderator, user');
          } catch (error) {
            console.warn('⚠️ Не удалось обновить список ролей пользователей:', error.message);
          }
        };

        ensureUserRoles();

        const DEFAULT_ALLOWED_ORIGINS = [
          'http://151.247.196.66:3000',
          'http://151.247.196.66:3002',
          'http://151.247.196.66:3005',
          'http://localhost:3000',
          'http://127.0.0.1:3000',
          'http://localhost:3005',
          'http://127.0.0.1:3005',
          'http://localhost:5173',
          'http://127.0.0.1:5173'
        ];

        const configuredOrigins = (process.env.CORS_ORIGINS || '')
          .split(',')
          .map(origin => origin.trim())
          .filter(Boolean);

        const allowAnyOrigin = configuredOrigins.includes('*');
        const allowedOrigins = new Set([
          ...DEFAULT_ALLOWED_ORIGINS,
          ...configuredOrigins.filter(origin => origin !== '*')
        ]);
        const corsMethods = 'GET, POST, PUT, DELETE, OPTIONS, PATCH, HEAD';
        const corsHeaders = 'Origin, X-Requested-With, Content-Type, Accept, Authorization, user-id, x-user-id';

        const isOriginAllowed = (origin) => !origin || allowAnyOrigin || allowedOrigins.has(origin);
        const getCorsOrigin = (origin) => {
          if (!origin) {
            return DEFAULT_ALLOWED_ORIGINS[0];
          }
          return isOriginAllowed(origin) ? origin : null;
        };

        const socketCorsOrigin = (origin, callback) => {
          const allowed = isOriginAllowed(origin);
          if (!allowed) {
            console.warn(`CORS blocked Socket.IO origin: ${origin}`);
          }
          callback(null, allowed);
        };

        
        app.use((req, res, next) => {
          const origin = req.headers.origin;
          const corsOrigin = getCorsOrigin(origin);

          if (corsOrigin) {
            res.setHeader('Access-Control-Allow-Origin', corsOrigin);
            res.setHeader('Vary', 'Origin');
            res.setHeader('Access-Control-Allow-Methods', corsMethods);
            res.setHeader('Access-Control-Allow-Headers', corsHeaders);
            res.setHeader('Access-Control-Allow-Credentials', 'true');
            res.setHeader('Access-Control-Expose-Headers', 'Content-Range, X-Content-Range');
          }

          if (req.method === 'OPTIONS') {
            return corsOrigin ? res.sendStatus(204) : res.sendStatus(403);
          }

          next();
        });

  const ensureDirectories = () => {
    const directories = [
      'uploads',
      'uploads/avatars', 
      'uploads/banners',
      'uploads/audio',
      'uploads/images',
      'uploads/videos',
      'uploads/files',
      'uploads/gallery' 
    ];
    
    directories.forEach(dir => {
      const fullPath = path.join(__dirname, dir);
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
        console.log(`Created directory: ${fullPath}`);
      }
      
      // Проверяем права на запись
      try {
        fs.accessSync(fullPath, fs.constants.W_OK);
        console.log(`Write access OK: ${fullPath}`);
      } catch (accessError) {
        console.error(`No write access to: ${fullPath}`, accessError);
      }
    });
  };

  // Вызываем при запуске сервера
  ensureDirectories();



       // =========================== НАСТРОЙКА CORS (УЖЕ ПРИМЕНЕН ВЫШЕ) ============================

app.use(express.json());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));




        // =========================== ОБСЛУЖИВАНИЕ СТАТИЧЕСКИХ ФАЙЛОВ ============================

        // Serving статических файлов из папок uploads (основная папка в корне проекта)
        app.use('/uploads', express.static(path.join(__dirname, '../../uploads'), {
          setHeaders: (res, path) => {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        }));

        // Fallback для локальных uploads в express папке
        app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
          setHeaders: (res, path) => {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        }));

        app.use('/uploads/gallery', express.static(path.join(__dirname, 'uploads/gallery'), {
    setHeaders: (res, path) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }));

        const profileStorage = multer.diskStorage({
    destination: function (req, file, cb) {
      if (file.fieldname === 'avatar') {
        const dir = 'uploads/avatars/';
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
      } else if (file.fieldname === 'banner') {
        const dir = 'uploads/banners/';
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        cb(null, dir);
      } else {
        cb(new Error('Unexpected field'), false);
      }
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
  });

  const uploadProfile = multer({ 
    storage: profileStorage,
    limits: {
      fileSize: 5 * 1024 * 1024 // 5MB
    },
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed!'), false);
      }
    }
  }).fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'banner', maxCount: 1 }
  ]);

        const bannerStorage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, 'uploads/banners/')
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, 'banner-' + uniqueSuffix + path.extname(file.originalname));
    }
  });

  const uploadBanner = multer({ 
    storage: bannerStorage,
    limits: {
      fileSize: 5 * 1024 * 1024 
    },
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed for banners!'), false);
      }
    }
  });

  const bannersDir = path.join(__dirname, 'uploads/banners');
  if (!fs.existsSync(bannersDir)) {
    fs.mkdirSync(bannersDir, { recursive: true });
  }
  
  // Обслуживание статических файлов с правильными заголовками
  app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res, path) => {
      // Отключаем кэширование для разработки
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      // Устанавливаем правильные заголовки для изображений
      if (path.endsWith('.jpg') || path.endsWith('.jpeg')) {
        res.setHeader('Content-Type', 'image/jpeg');
      } else if (path.endsWith('.png')) {
        res.setHeader('Content-Type', 'image/png');
      } else if (path.endsWith('.gif')) {
        res.setHeader('Content-Type', 'image/gif');
      } else if (path.endsWith('.webp')) {
        res.setHeader('Content-Type', 'image/webp');
      }
    }
  }));

        // =========================== НАСТРОЙКА SOCKET.IO ============================
        const io = socketIo(server, {
          cors: {
            origin: socketCorsOrigin,
            credentials: true,
            methods: corsMethods.split(', '),
            allowedHeaders: corsHeaders.split(', ')
          },
          allowEIO3: true,
          transports: ['websocket', 'polling'],
          pingInterval: 25000,
          pingTimeout: 60000
        });

        console.log('✅ Socket.IO инициализирован');
        console.log('   Transports: websocket, polling');
        console.log(`   CORS origins: ${allowAnyOrigin ? 'any' : Array.from(allowedOrigins).join(', ')}`);
        console.log('   Path: /socket.io/');

        let transporter = null;
        
        // ❌ SMTP ОТКЛЮЧЕН - не требуется
        /*
        try {
          transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 587,
            secure: false,
            auth: {
              user: "Yra222225522@gmail.com",
              pass: "hoxz zegf yeix jgoo",
            },
            tls: {
              rejectUnauthorized: false
            },
            connectionTimeout: 60000,
            greetingTimeout: 30000,
            socketTimeout: 60000
          });

          // Тестируем подключение к SMTP серверу при запуске
          transporter.verify((error, success) => {
            if (error) {
              console.error('❌ Ошибка подключения к SMTP серверу:', error);
              console.error('Проверьте настройки сети и данные для входа');
            } else {
              console.log('✅ SMTP сервер готов к отправке сообщений');
            }
          });
        } catch (error) {
          console.error('⚠️ Не удалось инициализировать nodemailer:', error.message);
          console.log('Email подтверждение будет отключено');
          transporter = null;
        }
        */
        console.log('ℹ️ Email/SMTP отключён');

        // =========================== НАСТРОЙКА MULTER ДЛЯ ЗАГРУЗКИ ФАЙЛОВ ============================
        const audioDir = path.join(__dirname, 'uploads/audio');
        if (!fs.existsSync(audioDir)) {
          fs.mkdirSync(audioDir, { recursive: true });
        }

        // Обслуживание статических файлов
  app.use('/uploads/avatars', express.static(path.join(__dirname, 'uploads/avatars'), {
    setHeaders: (res, path) => {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }));

  app.use('/uploads/banners', express.static(path.join(__dirname, 'uploads/banners'), {
    setHeaders: (res, path) => {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }));

        const audioStorage = multer.diskStorage({
          destination: function (req, file, cb) {
            cb(null, 'uploads/audio/')
          },
          filename: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, 'voice-' + uniqueSuffix + '.webm'); 
          }
        });

        const uploadAudio = multer({
          storage: audioStorage,
          limits: {
            fileSize: 10 * 1024 * 1024
          },
          fileFilter: (req, file, cb) => {
            if (file.mimetype.startsWith('audio/')) {
              cb(null, true);
            } else {
              cb(new Error('Разрешены только аудио файлы!'), false);
            }
          }
        });

        const uploadsDir = path.join(__dirname, 'uploads');
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
        }

        const mediaStorage = multer.diskStorage({
          destination: function (req, file, cb) {
            const fileType = file.mimetype.startsWith('image/') ? 'images' : 
                            file.mimetype.startsWith('video/') ? 'videos' : 'files';
            const dir = `uploads/${fileType}`;
            
            if (!fs.existsSync(dir)) {
              fs.mkdirSync(dir, { recursive: true });
            }
            cb(null, dir);
          },
          filename: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            const extension = path.extname(file.originalname);
            cb(null, file.fieldname + '-' + uniqueSuffix + extension);
          }
        });

        const upload = multer({ 
          storage: mediaStorage,
          limits: {
            fileSize: 200 * 1024 * 1024
          },
          fileFilter: (req, file, cb) => {
            if (file.mimetype.startsWith('image/') || 
                file.mimetype.startsWith('video/') ||
                file.mimetype === 'application/pdf' ||
                file.mimetype === 'application/msword' ||
                file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                file.mimetype === 'text/plain') {
              cb(null, true);
            } else {
              cb(new Error('Разрешены только изображения, видео, PDF, Word и текстовые файлы!'), false);
            }
          }
        });

        const avatarStorage = multer.diskStorage({
          destination: function (req, file, cb) {
            cb(null, 'uploads/avatars/')
          },
          filename: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            cb(null, 'avatar-' + uniqueSuffix + path.extname(file.originalname));
          }
        });

        const uploadAvatar = multer({ 
          storage: avatarStorage,
          limits: {
            fileSize: 5 * 1024 * 1024 
          },
          fileFilter: (req, file, cb) => {
            if (file.mimetype.startsWith('image/')) {
              cb(null, true);
            } else {
              cb(new Error('Only image files are allowed for avatars!'), false);
            }
          }
        });

        const avatarsDir = path.join(__dirname, 'uploads/avatars');
        if (!fs.existsSync(avatarsDir)) {
          fs.mkdirSync(avatarsDir, { recursive: true });
        }

        const PORT = process.env.PORT || 5001;
        const activeUsers = new Map();

        // =========================== SOCKET.IO ОБРАБОТЧИКИ ============================
        io.on('connection', (socket) => {
          console.log('Пользователь подключился:', socket.id);

          socket.on('register_user', async (userId) => {
            activeUsers.set(userId.toString(), socket.id);
          
            await db.execute(
              'UPDATE users SET is_online = TRUE, last_seen = NOW() WHERE user_id = ?',
              [userId]
            );
            
            // Отправляем список всех онлайн пользователей текущему пользователю
            const onlineUsers = Array.from(activeUsers.keys()).map(id => parseInt(id));
            socket.emit('online_users_list', onlineUsers);
            
            // Уведомляем ВСЕ клиентов (включая текущего) об онлайне нового пользователя
            io.emit('user_online', parseInt(userId));
            
            console.log('User registered:', userId, 'Active users:', onlineUsers);
          });

          // Обработчик лайков постов
          socket.on('like_post', async (data) => {
            try {
              const { post_id, user_id } = data;
              
              if (!post_id || !user_id) {
                socket.emit('like_error', { error: 'Отсутствуют обязательные параметры' });
                return;
              }

              const [existingLikes] = await db.execute(
                'SELECT * FROM post_likes WHERE post_id = ? AND user_id = ?',
                [post_id, user_id]
              );

              let is_liked;
              let likes_count;

              if (existingLikes.length > 0) {
                // Удаляем лайк
                await db.execute(
                  'DELETE FROM post_likes WHERE post_id = ? AND user_id = ?',
                  [post_id, user_id]
                );
                
                await db.execute(
                  'UPDATE posts SET likes_count = GREATEST(0, likes_count - 1) WHERE post_id = ?',
                  [post_id]
                );

                is_liked = false;
                
                // Отправляем всем пользователям
                activeUsers.forEach((socketId) => {
                  io.to(socketId).emit('post_unliked', {
                    post_id: parseInt(post_id),
                    user_id: parseInt(user_id)
                  });
                });
              } else {
                // Добавляем лайк
                await db.execute(
                  'INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)',
                  [post_id, user_id]
                );
                
                await db.execute(
                  'UPDATE posts SET likes_count = likes_count + 1 WHERE post_id = ?',
                  [post_id]
                );

                is_liked = true;
                
                // Отправляем всем пользователям
                activeUsers.forEach((socketId) => {
                  io.to(socketId).emit('post_liked', {
                    post_id: parseInt(post_id),
                    user_id: parseInt(user_id)
                  });
                });

                // Создаем уведомление для автора поста
                const [posts] = await db.execute(
                  'SELECT user_id FROM posts WHERE post_id = ?',
                  [post_id]
                );
                
                if (posts.length > 0 && posts[0].user_id !== user_id) {
                  await db.execute(
                    'INSERT INTO notifications (user_id, from_user_id, type, post_id) VALUES (?, ?, "like", ?)',
                    [posts[0].user_id, user_id, post_id]
                  );
                }
              }

            } catch (error) {
              console.error('Ошибка лайка через WebSocket:', error);
              socket.emit('like_error', { error: 'Не удалось обработать лайк' });
            }
          });

          socket.on('get_user_status', async (userIds) => {
            try {
              if (!Array.isArray(userIds) || userIds.length === 0) return;
              
              const placeholders = userIds.map(() => '?').join(',');
              const [users] = await db.execute(
                `SELECT user_id, is_online, last_seen FROM users WHERE user_id IN (${placeholders})`,
                userIds
              );
              
              socket.emit('user_status_update', users);
            } catch (error) {
              console.error('Ошибка получения статуса пользователей:', error);
            }
          });

          socket.on('user_activity', async (userId) => {
            try {
              await db.execute(
                'UPDATE users SET last_seen = NOW() WHERE user_id = ?',
                [userId]
              );
            } catch (error) {
              console.error('Ошибка обновления активности:', error);
            }
          });

          socket.on('send_message', async (messageData) => {
            try {
              const { chat_id, user_id, content, message_type = 'text', attachment_url = null } = messageData;
              
              const [result] = await db.execute(
                'INSERT INTO messages (chat_id, user_id, content, message_type, attachment_url) VALUES (?, ?, ?, ?, ?)',
                [chat_id, user_id, content, message_type, attachment_url]
              );

              const [messages] = await db.execute(`
                SELECT m.*, u.name as user_name, u.email as user_email 
                FROM messages m 
                JOIN users u ON m.user_id = u.user_id 
                WHERE m.message_id = ?
              `, [result.insertId]);

              const fullMessage = messages[0];

              const [participants] = await db.execute(
                'SELECT user_id FROM chat_participants WHERE chat_id = ?',
                [chat_id]
              );

              participants.forEach(participant => {
                const participantSocketId = activeUsers.get(participant.user_id.toString());
                if (participantSocketId) {
                  io.to(participantSocketId).emit('new_message', fullMessage);
                }
              });

              await db.execute(
                'UPDATE chats SET last_activity = NOW() WHERE chat_id = ?',
                [chat_id]
              );

            } catch (error) {
              console.error('Ошибка отправки сообщения:', error);
              socket.emit('message_error', { error: 'Не удалось отправить сообщение' });
            }
          });

          socket.on('create_chat', async (chatData) => {
            try {
              const { user_id, participant_id, chat_type = 'private', chat_name = null } = chatData;

              const firstUserId = Math.min(parseInt(user_id), parseInt(participant_id));
              const secondUserId = Math.max(parseInt(user_id), parseInt(participant_id));
              const lockKey = `private_chat_${firstUserId}_${secondUserId}`;
              const connection = await db.getConnection();

              let newChat;
              try {
                const [[lockRow]] = await connection.execute(
                  'SELECT GET_LOCK(?, 5) AS locked',
                  [lockKey]
                );

                if (lockRow?.locked !== 1) {
                  throw new Error('Не удалось получить lock для socket create_chat');
                }

                const [existingChats] = await connection.execute(`
                  SELECT cp1.chat_id
                  FROM chat_participants cp1
                  JOIN chat_participants cp2 ON cp1.chat_id = cp2.chat_id
                  JOIN chats c ON cp1.chat_id = c.chat_id
                  WHERE cp1.user_id = ? AND cp2.user_id = ? AND c.chat_type = 'private'
                  LIMIT 1
                `, [user_id, participant_id]);

                if (existingChats.length > 0) {
                  const [chats] = await connection.execute(`
                    SELECT c.*,
                          GROUP_CONCAT(u.user_id) as participant_ids,
                          GROUP_CONCAT(u.name) as participant_names
                    FROM chats c
                    JOIN chat_participants cp ON c.chat_id = cp.chat_id
                    JOIN users u ON cp.user_id = u.user_id
                    WHERE c.chat_id = ?
                    GROUP BY c.chat_id
                  `, [existingChats[0].chat_id]);
                  newChat = chats[0];
                } else {
                  const [chatResult] = await connection.execute(
                    'INSERT INTO chats (chat_type, chat_name, created_by) VALUES (?, ?, ?)',
                    [chat_type, chat_name, user_id]
                  );

                  const chatId = chatResult.insertId;

                  await connection.execute(
                    'INSERT INTO chat_participants (chat_id, user_id) VALUES (?, ?), (?, ?)',
                    [chatId, user_id, chatId, participant_id]
                  );

                  const [chats] = await connection.execute(`
                    SELECT c.*,
                          GROUP_CONCAT(u.user_id) as participant_ids,
                          GROUP_CONCAT(u.name) as participant_names
                    FROM chats c
                    JOIN chat_participants cp ON c.chat_id = cp.chat_id
                    JOIN users u ON cp.user_id = u.user_id
                    WHERE c.chat_id = ?
                    GROUP BY c.chat_id
                  `, [chatId]);
                  newChat = chats[0];
                }
              } finally {
                try {
                  await connection.execute('SELECT RELEASE_LOCK(?)', [lockKey]);
                } catch (lockReleaseError) {
                  console.error('Ошибка RELEASE_LOCK socket create_chat:', lockReleaseError.message);
                }
                connection.release();
              }

              [user_id, participant_id].forEach(userId => {
                const userSocketId = activeUsers.get(userId.toString());
                if (userSocketId) {
                  io.to(userSocketId).emit('chat_created', newChat);
                }
              });

            } catch (error) {
              console.error('Ошибка создания чата:', error);
              socket.emit('chat_error', { error: 'Не удалось создать чат' });
            }
          });

          socket.on('update_message', async (updateData) => {
            try {
              const { message_id, content, user_id } = updateData;
              
              const [result] = await db.execute(
                'UPDATE messages SET content = ?, is_edited = TRUE WHERE message_id = ? AND user_id = ?',
                [content, message_id, user_id]
              );

              if (result.affectedRows === 0) {
                socket.emit('message_update_error', { error: 'Сообщение не найдено или нет прав для редактирования' });
                return;
              }

              const [messages] = await db.execute(`
                SELECT m.*, u.name as user_name, u.email as user_email 
                FROM messages m 
                JOIN users u ON m.user_id = u.user_id 
                WHERE m.message_id = ?
              `, [message_id]);

              const updatedMessage = messages[0];

              const [participants] = await db.execute(
                'SELECT user_id FROM chat_participants WHERE chat_id = ?',
                [updatedMessage.chat_id]
              );

              participants.forEach(participant => {
                const participantSocketId = activeUsers.get(participant.user_id.toString());
                if (participantSocketId) {
                  io.to(participantSocketId).emit('message_updated', updatedMessage);
                }
              });

            } catch (error) {
              console.error('Ошибка обновления сообщения:', error);
              socket.emit('message_update_error', { error: 'Не удалось обновить сообщение' });
            }
          });

          socket.on('delete_message', async (deleteData) => {
            try {
              const { message_id, user_id } = deleteData;
              
              const [result] = await db.execute(
                'DELETE FROM messages WHERE message_id = ? AND user_id = ?',
                [message_id, user_id]
              );

              if (result.affectedRows === 0) {
                socket.emit('message_delete_error', { error: 'Сообщение не найдено или нет прав для удаления' });
                return;
              }

              socket.emit('message_deleted', { message_id });

            } catch (error) {
              console.error('Ошибка удаления сообщения:', error);
              socket.emit('message_delete_error', { error: 'Не удалось удалить сообщение' });
            }
          });

          socket.on('disconnect', async () => {
            for (let [userId, socketId] of activeUsers.entries()) {
              if (socketId === socket.id) {
                activeUsers.delete(userId);
                
                await db.execute(
                  'UPDATE users SET is_online = FALSE, last_seen = NOW() WHERE user_id = ?',
                  [userId]
                );
                
                // Уведомляем ВСЕ клиентов об офлайне пользователя
                io.emit('user_offline', parseInt(userId));
                console.log('User disconnected:', userId);
                break;
              }
            }
          });
        });

        // =========================== API ДЛЯ ЧАТОВ И СООБЩЕНИЙ ============================
        app.get('/chats/check/:userId/:participantId', async (req, res) => {
          try {
            const { userId, participantId } = req.params;
            
            const [chats] = await db.execute(`
              SELECT cp1.chat_id 
              FROM chat_participants cp1
              JOIN chat_participants cp2 ON cp1.chat_id = cp2.chat_id
              JOIN chats c ON cp1.chat_id = c.chat_id
              WHERE cp1.user_id = ? AND cp2.user_id = ? AND c.chat_type = 'private'
            `, [userId, participantId]);

            if (chats.length > 0) {
              res.json({ exists: true, chat_id: chats[0].chat_id });
            } else {
              res.json({ exists: false });
            }
          } catch(error) {
            console.error(error);
            res.status(500).json({error: 'Database error'});
          }
        });

        app.get('/chats/:userId', async (req, res) => {
          try {
            const userId = req.params.userId;
            
            const [chats] = await db.execute(`
              SELECT c.*, 
                    GROUP_CONCAT(u.user_id) as participant_ids,
                    GROUP_CONCAT(u.name) as participant_names,
                    (SELECT content FROM messages WHERE chat_id = c.chat_id ORDER BY created_at DESC LIMIT 1) as last_message,
                    (SELECT created_at FROM messages WHERE chat_id = c.chat_id ORDER BY created_at DESC LIMIT 1) as last_message_time,
                    (SELECT COUNT(*) FROM messages WHERE chat_id = c.chat_id AND is_read = FALSE AND user_id != ?) as unread_count
              FROM chats c
              JOIN chat_participants cp ON c.chat_id = cp.chat_id
              JOIN users u ON cp.user_id = u.user_id
              WHERE c.chat_id IN (SELECT chat_id FROM chat_participants WHERE user_id = ?)
              GROUP BY c.chat_id
              ORDER BY COALESCE(last_message_time, '1970-01-01') DESC, c.created_at DESC
            `, [userId, userId]);

            res.json(chats);
          } catch(error) {
            console.error(error);
            res.status(500).json({error: 'Database error'});
          }
        });

        // Добавьте этот endpoint после существующего /chats/check
  app.post('/chats', async (req, res) => {
    try {
      const { user_id, participant_id, chat_type = 'private', chat_name = null } = req.body;
      
      console.log('Создание чата с данными:', req.body);

      if (!user_id || !participant_id) {
        return res.status(400).json({ error: 'user_id и participant_id обязательны' });
      }

      // Проверяем существование пользователей
      const [users] = await db.execute(
        'SELECT user_id FROM users WHERE user_id IN (?, ?)',
        [user_id, participant_id]
      );

      if (users.length !== 2) {
        return res.status(404).json({ error: 'Один из пользователей не найден' });
      }

      const firstUserId = Math.min(parseInt(user_id), parseInt(participant_id));
      const secondUserId = Math.max(parseInt(user_id), parseInt(participant_id));
      const lockKey = `private_chat_${firstUserId}_${secondUserId}`;
      const connection = await db.getConnection();

      try {
        const [[lockRow]] = await connection.execute(
          'SELECT GET_LOCK(?, 5) AS locked',
          [lockKey]
        );

        if (lockRow?.locked !== 1) {
          throw new Error('Не удалось получить lock для создания чата');
        }

        const [existingChats] = await connection.execute(`
          SELECT cp1.chat_id
          FROM chat_participants cp1
          JOIN chat_participants cp2 ON cp1.chat_id = cp2.chat_id
          JOIN chats c ON cp1.chat_id = c.chat_id
          WHERE cp1.user_id = ? AND cp2.user_id = ? AND c.chat_type = 'private'
          LIMIT 1
        `, [user_id, participant_id]);

        if (existingChats.length > 0) {
          console.log('Чат уже существует:', existingChats[0].chat_id);
          const [chats] = await connection.execute(`
            SELECT c.*,
                  GROUP_CONCAT(u.user_id) as participant_ids,
                  GROUP_CONCAT(u.name) as participant_names
            FROM chats c
            JOIN chat_participants cp ON c.chat_id = cp.chat_id
            JOIN users u ON cp.user_id = u.user_id
            WHERE c.chat_id = ?
            GROUP BY c.chat_id
          `, [existingChats[0].chat_id]);

          return res.status(200).json(chats[0]);
        }

        await connection.beginTransaction();

        try {
          const [chatResult] = await connection.execute(
            'INSERT INTO chats (chat_type, chat_name, created_by) VALUES (?, ?, ?)',
            [chat_type, chat_name, user_id]
          );

          const chatId = chatResult.insertId;

          await connection.execute(
            'INSERT INTO chat_participants (chat_id, user_id) VALUES (?, ?), (?, ?)',
            [chatId, user_id, chatId, participant_id]
          );

          const [chats] = await connection.execute(`
            SELECT c.*,
                  GROUP_CONCAT(u.user_id) as participant_ids,
                  GROUP_CONCAT(u.name) as participant_names
            FROM chats c
            JOIN chat_participants cp ON c.chat_id = cp.chat_id
            JOIN users u ON cp.user_id = u.user_id
            WHERE c.chat_id = ?
            GROUP BY c.chat_id
          `, [chatId]);

          await connection.commit();

          const newChat = chats[0];
          console.log('Чат успешно создан:', newChat);

          [user_id, participant_id].forEach(userId => {
            const userSocketId = activeUsers.get(userId.toString());
            if (userSocketId) {
              io.to(userSocketId).emit('chat_created', newChat);
            }
          });

          return res.status(201).json(newChat);
        } catch (transactionError) {
          await connection.rollback();
          throw transactionError;
        }
      } finally {
        try {
          await connection.execute('SELECT RELEASE_LOCK(?)', [lockKey]);
        } catch (lockReleaseError) {
          console.error('Ошибка RELEASE_LOCK /chats:', lockReleaseError.message);
        }
        connection.release();
      }

    } catch (error) {
      console.error('Ошибка создания чата:', error);
      res.status(500).json({ error: 'Не удалось создать чат: ' + error.message });
    }
  });

        app.get('/messages/:chatId', async (req, res) => {
          try {
            const chatId = req.params.chatId;
            const { userId } = req.query;
            
            const [messages] = await db.execute(`
              SELECT m.*, u.name as user_name, u.email as user_email 
              FROM messages m 
              JOIN users u ON m.user_id = u.user_id 
              WHERE m.chat_id = ? 
              ORDER BY m.created_at ASC
            `, [chatId]);

            if (userId) {
              await db.execute(
                'UPDATE messages SET is_read = TRUE, read_at = NOW() WHERE chat_id = ? AND user_id != ? AND is_read = FALSE',
                [chatId, userId]
              );
            }

            res.json(messages);
          } catch(error) {
            console.error(error);
            res.status(500).json({error: 'Database error'});
          }
        });

        app.put('/messages/:messageId', async (req, res) => {
          try {
            const { messageId } = req.params;
            const { content, user_id } = req.body;

            if (!content || !user_id) {
              return res.status(400).json({ error: 'content и user_id обязательны' });
            }

            const [result] = await db.execute(
              'UPDATE messages SET content = ?, is_edited = TRUE WHERE message_id = ? AND user_id = ?',
              [content, messageId, user_id]
            );

            if (result.affectedRows === 0) {
              return res.status(404).json({ error: 'Сообщение не найдено или нет прав для редактирования' });
            }

            const [messages] = await db.execute(`
              SELECT m.*, u.name as user_name, u.email as user_email 
              FROM messages m 
              JOIN users u ON m.user_id = u.user_id 
              WHERE m.message_id = ?
            `, [messageId]);

            const updatedMessage = messages[0];

            res.json(updatedMessage);
          } catch (error) {
            console.error('Ошибка редактирования сообщения:', error);
            res.status(500).json({ error: 'Database error' });
          }
        });

        app.delete('/messages/:messageId', async (req, res) => {
          try {
            const { messageId } = req.params;
            const { user_id } = req.body;

            if (!user_id) {
              return res.status(400).json({ error: 'user_id обязателен' });
            }

            const [result] = await db.execute(
              'DELETE FROM messages WHERE message_id = ? AND user_id = ?',
              [messageId, user_id]
            );

            if (result.affectedRows === 0) {
              return res.status(404).json({ error: 'Сообщение не найдено или нет прав для удаления' });
            }

            res.json({ message: 'Сообщение успешно удалено' });
          } catch (error) {
            console.error('Ошибка удаления сообщения:', error);
            res.status(500).json({ error: 'Database error' });
          }
        });

        // =========================== API ДЛЯ ЗАГРУЗКИ ФАЙЛОВ ============================
        app.post('/messages/upload-voice', uploadAudio.single('audio'), async (req, res) => {
          try {
            const { chat_id, user_id, duration } = req.body;
            
            if (!req.file) {
              return res.status(400).json({ error: 'Аудио файл не загружен' });
            }

            if (!chat_id || !user_id) {
              return res.status(400).json({ error: 'chat_id и user_id обязательны' });
            }

            const attachment_url = `/uploads/audio/${req.file.filename}`;

            const [result] = await db.execute(
              'INSERT INTO messages (chat_id, user_id, content, message_type, attachment_url, duration) VALUES (?, ?, ?, ?, ?, ?)',
              [chat_id, user_id, 'Голосовое сообщение', 'voice', attachment_url, duration || 0]
            );

            const [messages] = await db.execute(`
              SELECT m.*, u.name as user_name, u.email as user_email 
              FROM messages m 
              JOIN users u ON m.user_id = u.user_id 
              WHERE m.message_id = ?
            `, [result.insertId]);

            const fullMessage = messages[0];

            const [participants] = await db.execute(
              'SELECT user_id FROM chat_participants WHERE chat_id = ?',
              [chat_id]
            );

            participants.forEach(participant => {
              const participantSocketId = activeUsers.get(participant.user_id.toString());
              if (participantSocketId) {
                io.to(participantSocketId).emit('new_message', fullMessage);
              }
            });

            await db.execute(
              'UPDATE chats SET last_activity = NOW() WHERE chat_id = ?',
              [chat_id]
            );

            res.json({
              message: 'Голосовое сообщение успешно отправлено',
              uploadedMessage: fullMessage
            });

          } catch (error) {
            console.error('Ошибка загрузки голосового сообщения:', error);
            res.status(500).json({ error: 'Ошибка загрузки голосового сообщения: ' + error.message });
          }
        });

        app.post('/messages/upload', upload.single('file'), async (req, res) => {
          try {
            const { chat_id, user_id } = req.body;
            
            if (!req.file) {
              return res.status(400).json({ error: 'Файл не загружен' });
            }

            if (!chat_id || !user_id) {
              return res.status(400).json({ error: 'chat_id и user_id обязательны' });
            }

            let message_type = 'file';
            let content = req.file.originalname;
            
            if (req.file.mimetype.startsWith('image/')) {
              message_type = 'image';
              content = 'Изображение';
            } else if (req.file.mimetype.startsWith('video/')) {
              message_type = 'video';
              content = 'Видео';
            }

            const fileType = req.file.mimetype.startsWith('image/') ? 'images' : 
                            req.file.mimetype.startsWith('video/') ? 'videos' : 'files';
            const attachment_url = `/uploads/${fileType}/${req.file.filename}`;

            const [result] = await db.execute(
              'INSERT INTO messages (chat_id, user_id, content, message_type, attachment_url) VALUES (?, ?, ?, ?, ?)',
              [chat_id, user_id, content, message_type, attachment_url]
            );

            const [messages] = await db.execute(`
              SELECT m.*, u.name as user_name, u.email as user_email 
              FROM messages m 
              JOIN users u ON m.user_id = u.user_id 
              WHERE m.message_id = ?
            `, [result.insertId]);

            const fullMessage = messages[0];

            const [participants] = await db.execute(
              'SELECT user_id FROM chat_participants WHERE chat_id = ?',
              [chat_id]
            );

            participants.forEach(participant => {
              const participantSocketId = activeUsers.get(participant.user_id.toString());
              if (participantSocketId) {
                io.to(participantSocketId).emit('new_message', fullMessage);
              }
            });

            await db.execute(
              'UPDATE chats SET last_activity = NOW() WHERE chat_id = ?',
              [chat_id]
            );

            res.json({
              message: 'Файл успешно загружен',
              uploadedMessage: fullMessage
            });

          } catch (error) {
            console.error('Ошибка загрузки файла:', error);
            res.status(500).json({ error: 'Ошибка загрузки файла: ' + error.message });
          }
        });


        const requireStaff = async (req, res, next) => {
          try {
            const userId = req.headers['x-user-id'] || req.query.userId || req.query.current_user_id || req.body?.user_id;

            if (!userId) {
              return res.status(401).json({ error: 'Требуется авторизация администратора или модератора' });
            }

            const [users] = await db.execute(
              'SELECT user_id, role, is_active FROM users WHERE user_id = ?',
              [userId]
            );

            if (users.length === 0) {
              return res.status(401).json({ error: 'Пользователь не найден' });
            }

            if (!STAFF_ROLES.includes(users[0].role)) {
              return res.status(403).json({ error: 'Доступ запрещён: требуется роль администратора или модератора' });
            }

            if (users[0].is_active === 0) {
              return res.status(403).json({ error: 'Доступ запрещён: пользователь заблокирован' });
            }

            req.adminUser = users[0];
            next();
          } catch (error) {
            console.error('Ошибка проверки прав модерации:', error);
            res.status(500).json({ error: 'Ошибка проверки прав модерации' });
          }
        };

        const requireAdminRole = (req, res, next) => {
          if (req.adminUser?.role !== 'admin') {
            return res.status(403).json({ error: 'Доступ запрещён: требуется роль администратора' });
          }

          next();
        };

        app.use('/admin', requireStaff);

        // =========================== API ДЛЯ АДМИНИСТРАТОРА ============================


        // Получение всех постов для админ-панели (исправленная версия)
        app.get('/admin/posts', async (req, res) => {
          let connection;
          try {
            console.log('=== НАЧАЛО ЗАПРОСА ADMIN/POSTS ===');
            
            const { limit = '100' } = req.query;
            console.log('Получен лимит:', limit);
            
            // Получаем соединение для отладки
            connection = await db.getConnection();
            
            // Сначала просто получаем все посты без сложных JOIN
            const simpleQuery = `
              SELECT 
                post_id,
                user_id,
                title,
                content,
                image_url,
                is_public,
                is_published,
                created_at,
                updated_at
              FROM posts 
              ORDER BY created_at DESC
            `;
            
            console.log('Выполняем простой запрос постов');
            const [posts] = await connection.execute(simpleQuery);
            console.log(`Найдено постов в БД: ${posts.length}`);

            if (posts.length === 0) {
              console.log('В базе данных нет постов');
              return res.json([]);
            }

            // Теперь для каждого поста получаем информацию об авторе и счетчики
            const postsWithDetails = [];
            
            for (const post of posts) {
              try {
                // Получаем информацию об авторе
                const [users] = await connection.execute(
                  'SELECT name, email FROM users WHERE user_id = ?',
                  [post.user_id]
                );
                
                const author = users[0] || { name: 'Неизвестный', email: 'unknown@example.com' };

                // Получаем счетчики
                const [likes] = await connection.execute(
                  'SELECT COUNT(*) as count FROM post_likes WHERE post_id = ?',
                  [post.post_id]
                );

                const [comments] = await connection.execute(
                  'SELECT COUNT(*) as count FROM comments WHERE post_id = ?',
                  [post.post_id]
                );

                postsWithDetails.push({
                  post_id: post.post_id,
                  user_id: post.user_id,
                  title: post.title,
                  content: post.content,
                  image_url: post.image_url,
                  is_public: Boolean(post.is_public),
                  is_published: Boolean(post.is_published),
                  created_at: post.created_at,
                  updated_at: post.updated_at,
                  author_name: author.name,
                  author_email: author.email,
                  likes_count: likes[0]?.count || 0,
                  comments_count: comments[0]?.count || 0
                });

              } catch (postError) {
                console.error(`Ошибка обработки поста ${post.post_id}:`, postError);
                // Добавляем пост с базовой информацией
                postsWithDetails.push({
                  post_id: post.post_id,
                  user_id: post.user_id,
                  title: post.title,
                  content: post.content,
                  image_url: post.image_url,
                  is_public: Boolean(post.is_public),
                  is_published: Boolean(post.is_published),
                  created_at: post.created_at,
                  updated_at: post.updated_at,
                  author_name: 'Ошибка загрузки',
                  author_email: 'error@example.com',
                  likes_count: 0,
                  comments_count: 0
                });
              }
            }

            // Применяем лимит
            const limitNum = parseInt(limit);
            const finalPosts = isNaN(limitNum) ? postsWithDetails : postsWithDetails.slice(0, limitNum);
            
            console.log(`Возвращаем постов: ${finalPosts.length}`);
            console.log('=== УСПЕШНОЕ ЗАВЕРШЕНИЕ ЗАПРОСА ===');
            
            res.json(finalPosts);
            
          } catch (error) {
            console.error('=== КРИТИЧЕСКАЯ ОШИБКА В ADMIN/POSTS ===');
            console.error('Ошибка:', error.message);
            console.error('Stack:', error.stack);
            
            res.status(500).json({ 
              error: 'Database error',
              message: error.message,
              details: 'Ошибка при выполнении запроса к базе данных'
            });
          } finally {
            if (connection) {
              connection.release();
            }
          }
        });

        // Endpoint для проверки состояния базы данных
        app.get('/admin/debug', async (req, res) => {
          try {
            console.log('=== DEBUG INFORMATION ===');
            
            const connection = await db.getConnection();
            
            // Проверяем таблицу posts
            const [postsInfo] = await connection.execute('SHOW COLUMNS FROM posts');
            console.log('Структура таблицы posts:', postsInfo);
            
            const [postsCount] = await connection.execute('SELECT COUNT(*) as count FROM posts');
            console.log('Количество постов:', postsCount[0].count);
            
            // Проверяем таблицу users
            const [usersCount] = await connection.execute('SELECT COUNT(*) as count FROM users');
            console.log('Количество пользователей:', usersCount[0].count);
            
            // Пробуем выполнить простой запрос
            const [samplePosts] = await connection.execute('SELECT * FROM posts LIMIT 3');
            console.log('Пример постов:', samplePosts);
            
            connection.release();
            
            res.json({
              posts_structure: postsInfo,
              posts_count: postsCount[0].count,
              users_count: usersCount[0].count,
              sample_posts: samplePosts
            });
            
          } catch (error) {
            console.error('DEBUG ERROR:', error);
            res.status(500).json({ error: error.message });
          }
        });

        // Упрощенный endpoint для постов (без счетчиков)
        app.get('/admin/posts-simple', async (req, res) => {
          try {
            console.log('=== УПРОЩЕННЫЙ ЗАПРОС ПОСТОВ ===');
            
            const query = `
              SELECT 
                p.post_id,
                p.user_id,
                p.title,
                p.content,
                p.image_url,
                p.is_public,
                p.is_published,
                p.created_at,
                p.updated_at,
                u.name as author_name,
                u.email as author_email
              FROM posts p
              LEFT JOIN users u ON p.user_id = u.user_id
              ORDER BY p.created_at DESC
              LIMIT 100
            `;
            
            console.log('Выполняем упрощенный запрос');
            const [posts] = await db.execute(query);
            console.log(`Успешно загружено постов: ${posts.length}`);
            
            // Просто возвращаем посты без дополнительных запросов
            const simplePosts = posts.map(post => ({
              ...post,
              likes_count: 0,
              comments_count: 0,
              is_public: Boolean(post.is_public),
              is_published: Boolean(post.is_published)
            }));
            
            res.json(simplePosts);
            
          } catch (error) {
            console.error('Ошибка в упрощенном запросе:', error);
            res.status(500).json({ 
              error: 'Database error in simple query',
              message: error.message 
            });
          }
        });

        // Получение всех пользователей для админ-панели
        app.get('/admin/users', requireAdminRole, async (req, res) => {
          try {
            const [users] = await db.execute(`
              SELECT 
                user_id, 
                name, 
                surname,
                nick,
                email, 
                role, 
                is_active,
                is_online,
                is_confirmed,
                created_at, 
                last_seen,
                avatar_url,
                bio
              FROM users 
              ORDER BY created_at DESC
            `);
            res.json(users);
          } catch(error) {
            console.error('Ошибка загрузки пользователей для админ-панели:', error);
            res.status(500).json({error: 'Database error: ' + error.message});
          }
        });

        // Статистика для админ-панели
        app.get('/admin/statistics', async (req, res) => {
          try {
            // Общее количество пользователей
            const [totalUsers] = await db.execute('SELECT COUNT(*) as count FROM users');
            
            // Общее количество постов
            const [totalPosts] = await db.execute('SELECT COUNT(*) as count FROM posts');
            
            // Активные чаты (чаты с сообщениями за последние 24 часа)
            const [activeChats] = await db.execute(`
              SELECT COUNT(DISTINCT chat_id) as count 
              FROM messages 
              WHERE created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)
            `);
            
            // Онлайн пользователи
            const [onlineUsers] = await db.execute('SELECT COUNT(*) as count FROM users WHERE is_online = TRUE');
            
            // Новые пользователи за последнюю неделю
            const [newUsers] = await db.execute(`
              SELECT COUNT(*) as count 
              FROM users 
              WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY)
            `);
            
            // Новые посты за последнюю неделю
            const [newPosts] = await db.execute(`
              SELECT COUNT(*) as count 
              FROM posts 
              WHERE created_at > DATE_SUB(NOW(), INTERVAL 7 DAY)
            `);

            // Последние действия
            const [recentActivity] = await db.execute(`
              (SELECT 'post' as type, CONCAT('Новый пост от ', u.name) as details, p.created_at as timestamp
              FROM posts p
              JOIN users u ON p.user_id = u.user_id
              ORDER BY p.created_at DESC 
              LIMIT 5)
              UNION ALL
              (SELECT 'user' as type, CONCAT('Новый пользователь: ', name) as details, created_at as timestamp
              FROM users 
              ORDER BY created_at DESC 
              LIMIT 5)
              UNION ALL
              (SELECT 'message' as type, CONCAT('Новое сообщение от ', u.name) as details, m.created_at as timestamp
              FROM messages m
              JOIN users u ON m.user_id = u.user_id
              ORDER BY m.created_at DESC 
              LIMIT 5)
              ORDER BY timestamp DESC 
              LIMIT 10
            `);

            res.json({
              totalUsers: totalUsers[0].count,
              totalPosts: totalPosts[0].count,
              activeChats: activeChats[0].count,
              onlineUsers: onlineUsers[0].count,
              newUsers: newUsers[0].count,
              newPosts: newPosts[0].count,
              recentActivity
            });
          } catch (error) {
            console.error('Ошибка загрузки статистики:', error);
            res.status(500).json({ error: 'Database error: ' + error.message });
          }
        });


        // Удаление пользователя (с обработкой связанных данных)
        app.delete('/admin/users/:userId', requireAdminRole, async (req, res) => {
          let connection;
          try {
            const { userId } = req.params;
            const { current_user_id } = req.query;
            
            console.log('Попытка удаления пользователя:', userId, 'от пользователя:', current_user_id);

            // Проверяем существование пользователя
            const [users] = await db.execute('SELECT * FROM users WHERE user_id = ?', [userId]);
            if (users.length === 0) {
              return res.status(404).json({ error: 'Пользователь не найден' });
            }

            // Нельзя удалить самого себя
            if (parseInt(userId) === parseInt(current_user_id)) {
              return res.status(400).json({ error: 'Нельзя удалить самого себя' });
            }

            // Получаем соединение для транзакции
            connection = await db.getConnection();
            await connection.beginTransaction();

            try {
              console.log('Начинаем удаление связанных данных пользователя:', userId);

              // 1. Удаляем уведомления, связанные с пользователем
              await connection.execute('DELETE FROM notifications WHERE user_id = ? OR from_user_id = ?', [userId, userId]);
              console.log('Удалены уведомления');

              // 2. Удаляем лайки комментариев
              await connection.execute('DELETE FROM comment_likes WHERE user_id = ?', [userId]);
              console.log('Удалены лайки комментариев');

              // 3. Удаляем комментарии пользователя
              await connection.execute('DELETE FROM comments WHERE user_id = ?', [userId]);
              console.log('Удалены комментарии');

              // 4. Удаляем лайки постов
              await connection.execute('DELETE FROM post_likes WHERE user_id = ?', [userId]);
              console.log('Удалены лайки постов');

              // 5. Обновляем посты - устанавливаем user_id в NULL или удаляем
              // Сначала проверяем, есть ли посты у пользователя
              const [userPosts] = await connection.execute('SELECT post_id FROM posts WHERE user_id = ?', [userId]);
              if (userPosts.length > 0) {
                // Удаляем связанные с постами данные
                for (const post of userPosts) {
                  await connection.execute('DELETE FROM comments WHERE post_id = ?', [post.post_id]);
                  await connection.execute('DELETE FROM post_likes WHERE post_id = ?', [post.post_id]);
                }
                // Удаляем посты пользователя
                await connection.execute('DELETE FROM posts WHERE user_id = ?', [userId]);
                console.log('Удалены посты пользователя');
              }

              // 6. Обрабатываем дружеские связи
              await connection.execute('DELETE FROM friendships WHERE user_id1 = ? OR user_id2 = ?', [userId, userId]);
              console.log('Удалены дружеские связи');

              // 7. Обрабатываем чаты, где пользователь является создателем
              const [userChats] = await connection.execute('SELECT chat_id FROM chats WHERE created_by = ?', [userId]);
              if (userChats.length > 0) {
                for (const chat of userChats) {
                  // Удаляем сообщения в чате
                  await connection.execute('DELETE FROM messages WHERE chat_id = ?', [chat.chat_id]);
                  // Удаляем участников чата
                  await connection.execute('DELETE FROM chat_participants WHERE chat_id = ?', [chat.chat_id]);
                }
                // Удаляем чаты, созданные пользователем
                await connection.execute('DELETE FROM chats WHERE created_by = ?', [userId]);
                console.log('Удалены чаты, созданные пользователем');
              }

              // 8. Удаляем пользователя из чатов (как участника)
              await connection.execute('DELETE FROM chat_participants WHERE user_id = ?', [userId]);
              console.log('Удален пользователь из чатов');

              // 9. Удаляем сообщения пользователя
              await connection.execute('DELETE FROM messages WHERE user_id = ?', [userId]);
              console.log('Удалены сообщения пользователя');

              // 10. Удаляем категории пользователя
              await connection.execute('DELETE FROM user_categories WHERE user_id = ?', [userId]);
              console.log('Удалены категории пользователя');

              // 11. Наконец удаляем самого пользователя
              await connection.execute('DELETE FROM users WHERE user_id = ?', [userId]);
              console.log('Пользователь удален');

              // Фиксируем транзакцию
              await connection.commit();

              res.json({ 
                success: true,
                message: 'Пользователь и все связанные данные успешно удалены',
                user_id: parseInt(userId)
              });

            } catch (transactionError) {
              // Откатываем транзакцию в случае ошибки
              await connection.rollback();
              throw transactionError;
            }

          } catch (error) {
            console.error('Ошибка удаления пользователя:', error);
            res.status(500).json({ error: 'Database error: ' + error.message });
          } finally {
            if (connection) {
              connection.release();
            }
          }
        });

        // Удаление поста
        app.delete('/admin/posts/:postId', async (req, res) => {
          try {
            const { postId } = req.params;
            
            console.log('Попытка удаления поста:', postId);

            // Проверяем существование поста
            const [posts] = await db.execute('SELECT * FROM posts WHERE post_id = ?', [postId]);
            if (posts.length === 0) {
              return res.status(404).json({ error: 'Пост не найден' });
            }

            // Удаляем пост (каскадное удаление настроено в БД)
            await db.execute('DELETE FROM posts WHERE post_id = ?', [postId]);
            
            console.log('Пост успешно удален:', postId);
            
            res.json({ 
              success: true,
              message: 'Пост успешно удален',
              post_id: parseInt(postId)
            });
          } catch (error) {
            console.error('Ошибка удаления поста:', error);
            res.status(500).json({ error: 'Database error: ' + error.message });
          }
        });

        // Обновление статуса пользователя
        app.put('/admin/users/:userId/status', requireAdminRole, async (req, res) => {
          try {
            const { userId } = req.params;
            const { is_active } = req.body;
            
            console.log('Обновление статуса пользователя:', userId, is_active);

            // Проверяем существование пользователя
            const [users] = await db.execute('SELECT * FROM users WHERE user_id = ?', [userId]);
            if (users.length === 0) {
              return res.status(404).json({ error: 'Пользователь не найден' });
            }

            await db.execute(
              'UPDATE users SET is_active = ?, updated_at = NOW() WHERE user_id = ?',
              [is_active, userId]
            );
            
            console.log('Статус пользователя обновлен:', userId, is_active);
            
            res.json({ 
              success: true,
              message: 'Статус пользователя обновлен',
              user_id: parseInt(userId),
              is_active: is_active
            });
          } catch (error) {
            console.error('Ошибка обновления статуса:', error);
            res.status(500).json({ error: 'Database error: ' + error.message });
          }
        });

        // Обновление роли пользователя
        app.put('/admin/users/:userId/role', requireAdminRole, async (req, res) => {
          try {
            const { userId } = req.params;
            const { role } = req.body;
            const availableRoles = ['user', 'moderator', 'admin'];

            if (!availableRoles.includes(role)) {
              return res.status(400).json({ error: 'Недопустимая роль пользователя' });
            }

            if (parseInt(userId) === parseInt(req.adminUser.user_id)) {
              return res.status(400).json({ error: 'Нельзя изменить собственную роль' });
            }

            const [users] = await db.execute('SELECT user_id, role FROM users WHERE user_id = ?', [userId]);
            if (users.length === 0) {
              return res.status(404).json({ error: 'Пользователь не найден' });
            }

            await db.execute(
              'UPDATE users SET role = ?, updated_at = NOW() WHERE user_id = ?',
              [role, userId]
            );

            res.json({
              success: true,
              message: 'Роль пользователя обновлена',
              user_id: parseInt(userId),
              role
            });
          } catch (error) {
            console.error('Ошибка обновления роли:', error);
            res.status(500).json({ error: 'Database error: ' + error.message });
          }
        });

        // =========================== API ДЛЯ АУТЕНТИФИКАЦИИ И ПОЛЬЗОВАТЕЛЕЙ ============================
        app.get('/users', async (req, res) => {
          try {
            const [rows] = await db.execute('SELECT user_id, name, email, role, created_at, is_online, last_seen FROM users');
            res.json(rows);
          } catch(error) {
            console.error(error);
            res.status(500).json({error: 'Database error'});
          }
        });

        // API для получения расширенного статуса пользователя
  // API для получения статуса пользователя
  app.get('/api/users/:userId/status', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const [users] = await db.execute(
        `SELECT user_id, is_online, user_status, status_message, last_seen, last_activity 
        FROM users WHERE user_id = ?`,
        [userId]
      );

      if (users.length === 0) {
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      res.json(users[0]);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Получение предложенных друзей
  app.get('/api/users/suggested/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      
      // Находим пользователей, которые не являются друзьями и не имеют pending запросов
      const [suggestedUsers] = await db.execute(`
        SELECT DISTINCT u.user_id, u.name, u.email, u.avatar_url, u.is_online, u.last_seen
        FROM users u
        WHERE u.user_id != ?
          AND u.user_id NOT IN (
            SELECT 
              CASE 
                WHEN user_id1 = ? THEN user_id2 
                ELSE user_id1 
              END as friend_id
            FROM friendships 
            WHERE (user_id1 = ? OR user_id2 = ?) 
              AND status IN ('accepted', 'pending')
          )
          AND u.is_active = TRUE
        ORDER BY RAND()
        LIMIT 10
      `, [userId, userId, userId, userId]);

      res.json(suggestedUsers);
    } catch (error) {
      console.error('Error loading suggested friends:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // API для поиска пользователей
app.get('/api/users/search/:query', async (req, res) => {
  try {
    const query = `%${req.params.query}%`;
    
    const [users] = await db.execute(
      `SELECT 
        user_id, 
        name, 
        email, 
        avatar_url, 
        is_online, 
        last_seen,
        bio
      FROM users 
      WHERE (name LIKE ? OR email LIKE ? OR nick LIKE ?) 
        AND is_active = TRUE
      LIMIT 20`,
      [query, query, query]
    );

    res.json(users);
  } catch(error) {
    console.error('Search users error:', error);
    res.status(500).json({error: 'Database error'});
  }
});

// API для поиска постов
app.get('/api/posts/search', async (req, res) => {
  try {
    const { q, user_id } = req.query;
    const query = `%${q}%`;
    
    let sqlQuery = `
      SELECT 
        p.*, 
        u.name as author_name,
        u.avatar_url as author_avatar,
        (SELECT COUNT(*) FROM post_likes WHERE post_id = p.post_id) as likes_count,
        (SELECT COUNT(*) FROM comments WHERE post_id = p.post_id) as comments_count,
        (SELECT COUNT(*) FROM post_views WHERE post_id = p.post_id AND user_id <> p.user_id) as views_count
      FROM posts p
      JOIN users u ON p.user_id = u.user_id
      WHERE (p.content LIKE ? OR p.title LIKE ?)
        AND p.is_published = TRUE
    `;
    
    let params = [query, query];

    if (user_id && user_id !== 'undefined' && user_id !== 'null') {
      sqlQuery += ' AND (p.is_public = TRUE OR p.user_id = ?)';
      params.push(parseInt(user_id));
    } else {
      sqlQuery += ' AND p.is_public = TRUE';
    }
    
    sqlQuery += ' ORDER BY p.created_at DESC LIMIT 10';

    const [posts] = await db.execute(sqlQuery, params);
    res.json(posts);
  } catch(error) {
    console.error('Search posts error:', error);
    res.status(500).json({error: 'Database error'});
  }
});

// API для поиска чатов
app.get('/api/chats/search', async (req, res) => {
  try {
    const { q, user_id } = req.query;
    const query = `%${q}%`;
    
    const [chats] = await db.execute(`
      SELECT DISTINCT c.*,
        GROUP_CONCAT(u.name) as participant_names,
        (SELECT content FROM messages WHERE chat_id = c.chat_id ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT created_at FROM messages WHERE chat_id = c.chat_id ORDER BY created_at DESC LIMIT 1) as last_message_time,
        (SELECT COUNT(*) FROM messages WHERE chat_id = c.chat_id AND is_read = FALSE AND user_id != ?) as unread_count
      FROM chats c
      JOIN chat_participants cp ON c.chat_id = cp.chat_id
      JOIN users u ON cp.user_id = u.user_id
      WHERE c.chat_id IN (SELECT chat_id FROM chat_participants WHERE user_id = ?)
        AND (c.chat_name LIKE ? OR u.name LIKE ?)
      GROUP BY c.chat_id
      ORDER BY last_message_time DESC
      LIMIT 10
    `, [parseInt(user_id), parseInt(user_id), query, query]);

    res.json(chats);
  } catch(error) {
    console.error('Search chats error:', error);
    res.status(500).json({error: 'Database error'});
  }
});

  app.get('/api/users/search/:query', async (req, res) => {
    try {
      const query = `%${req.params.query}%`;
      
      const [users] = await db.execute(
        `SELECT user_id, name, email, avatar_url, is_online, last_seen, bio 
        FROM users 
        WHERE (name LIKE ? OR email LIKE ? OR nick LIKE ?) 
          AND is_active = TRUE
        LIMIT 20`,
        [query, query, query]
      );

      res.json(users);
    } catch(error) {
      console.error(error);
      res.status(500).json({error: 'Database error'});
    }
  });


  app.post('/api/users/statuses', async (req, res) => {
    try {
      const { userIds } = req.body;
      
      if (!Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({ error: 'Список ID пользователей обязателен' });
      }

      const placeholders = userIds.map(() => '?').join(',');
      const [users] = await db.execute(
        `SELECT user_id, is_online, user_status, status_message, last_seen, last_activity 
        FROM users WHERE user_id IN (${placeholders})`,
        userIds
      );

      res.json(users);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Database error' });
    }
  });



  app.get('/api/users/:userId/gallery', async (req, res) => {
    let connection;
    try {
      const { userId } = req.params;
      const { limit = 3 } = req.query;
      
      console.log('=== GALLERY API CALL ===');
      console.log('User ID:', userId);
      console.log('Limit:', limit);

      // Проверяем валидность userId
      if (!userId || isNaN(userId)) {
        return res.status(400).json({ 
          error: 'Invalid user ID',
          received: userId 
        });
      }

      const numericUserId = parseInt(userId);
      const numericLimit = parseInt(limit);

      // Получаем соединение
      connection = await db.getConnection();

      // Проверяем существование пользователя
      const [users] = await connection.execute(
        'SELECT user_id, name FROM users WHERE user_id = ?',
        [numericUserId]
      );

      if (users.length === 0) {
        return res.status(404).json({ 
          error: 'User not found',
          user_id: numericUserId
        });
      }

      console.log('User found:', users[0].name);

      // ИСПРАВЛЕННЫЙ ЗАПРОС - используем конкатенацию для LIMIT
      const query = `
        SELECT 
          gallery_id,
          user_id,
          image_url,
          thumbnail_url,
          description,
          created_at
        FROM user_gallery 
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT ${numericLimit}
      `;
      
      console.log('Executing query:', query);
      console.log('With parameter:', numericUserId);

      const [photos] = await connection.execute(query, [numericUserId]);

      // Получаем общее количество фото
      const [countResult] = await connection.execute(
        'SELECT COUNT(*) as total FROM user_gallery WHERE user_id = ?',
        [numericUserId]
      );

      console.log(`Found ${photos.length} photos for user ${numericUserId}`);

      const response = {
        photos: photos || [],
        total_count: countResult[0]?.total || 0,
        user: {
          id: users[0].user_id,
          name: users[0].name
        }
      };

      console.log('Sending response:', response);
      res.json(response);

    } catch (error) {
      console.error('❌ CRITICAL ERROR in gallery endpoint:');
      console.error('Error message:', error.message);
      console.error('Error code:', error.code);
      console.error('Error stack:', error.stack);
      
      res.status(500).json({ 
        error: 'Internal server error',
        message: error.message,
        code: error.code
      });
    } finally {
      if (connection) {
        connection.release();
      }
    }
  });

  // Загрузка фото в галерею
  const galleryStorage = multer.diskStorage({
    destination: function (req, file, cb) {
      const dir = 'uploads/gallery/';
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      cb(null, dir);
    },
    filename: function (req, file, cb) {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, 'gallery-' + uniqueSuffix + path.extname(file.originalname));
    }
  });

  const uploadGallery = multer({ 
    storage: galleryStorage,
    limits: {
      fileSize: 10 * 1024 * 1024 // 10MB
    },
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed!'), false);
      }
    }
  });

  app.post('/api/gallery/upload', uploadGallery.single('image'), async (req, res) => {
    try {
      const { userId, description = '', albumId } = req.body;
      
      if (!req.file) {
        return res.status(400).json({ error: 'Файл не загружен' });
      }

      if (!userId) {
        return res.status(400).json({ error: 'ID пользователя обязателен' });
      }

      const image_url = `/uploads/gallery/${req.file.filename}`;

      const [result] = await db.execute(
        'INSERT INTO user_gallery (user_id, image_url, description) VALUES (?, ?, ?)',
        [userId, image_url, description]
      );

      if (albumId) {
        const parsedAlbumId = parseInt(albumId);
        if (!Number.isNaN(parsedAlbumId)) {
          const [[album]] = await db.execute(
            'SELECT album_id FROM photo_albums WHERE album_id = ? AND user_id = ?',
            [parsedAlbumId, userId]
          );

          if (album) {
            await db.execute(
              'INSERT IGNORE INTO album_photos (album_id, gallery_id) VALUES (?, ?)',
              [parsedAlbumId, result.insertId]
            );
          }
        }
      }

      const [photos] = await db.execute(
        'SELECT * FROM user_gallery WHERE gallery_id = ?',
        [result.insertId]
      );

      res.json({
        message: 'Фото успешно загружено',
        photo: photos[0]
      });

    } catch (error) {
      console.error('Error uploading to gallery:', error);
      res.status(500).json({ error: 'Ошибка загрузки фото' });
    }
  });

  // Удаление фото из галереи
  app.delete('/api/gallery/:photoId', async (req, res) => {
    try {
      const { photoId } = req.params;
      const { userId } = req.body;

      const [photos] = await db.execute(
        'SELECT * FROM user_gallery WHERE gallery_id = ? AND user_id = ?',
        [photoId, userId]
      );

      if (photos.length === 0) {
        return res.status(404).json({ error: 'Фото не найдено или нет прав для удаления' });
      }

      // Удаляем файл с диска
      const photoPath = path.join(__dirname, photos[0].image_url);
      if (fs.existsSync(photoPath)) {
        fs.unlinkSync(photoPath);
      }

      await db.execute(
        'DELETE FROM user_gallery WHERE gallery_id = ?',
        [photoId]
      );

      res.json({ message: 'Фото успешно удалено' });
    } catch (error) {
      console.error('Error deleting gallery photo:', error);
      res.status(500).json({ error: 'Ошибка удаления фото' });
    }
  });

  // ===== GALLERY EXTRA ENDPOINTS =====

  // Авто-создание таблиц для лайков и комментариев галереи если не существуют
  (async () => {
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS gallery_likes (
          like_id INT AUTO_INCREMENT PRIMARY KEY,
          gallery_id INT NOT NULL,
          user_id INT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY unique_like (gallery_id, user_id),
          KEY idx_gallery_id (gallery_id),
          KEY idx_user_id (user_id),
          CONSTRAINT fk_gl_gallery FOREIGN KEY (gallery_id) REFERENCES user_gallery(gallery_id) ON DELETE CASCADE,
          CONSTRAINT fk_gl_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS gallery_comments (
          comment_id INT AUTO_INCREMENT PRIMARY KEY,
          gallery_id INT NOT NULL,
          user_id INT NOT NULL,
          content TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          KEY idx_gallery_id (gallery_id),
          KEY idx_user_id (user_id),
          CONSTRAINT fk_gc_gallery FOREIGN KEY (gallery_id) REFERENCES user_gallery(gallery_id) ON DELETE CASCADE,
          CONSTRAINT fk_gc_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS photo_albums (
          album_id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          title VARCHAR(255) NOT NULL,
          description TEXT NULL,
          is_private TINYINT(1) NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          KEY idx_album_user (user_id),
          CONSTRAINT fk_album_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS album_photos (
          album_photo_id INT AUTO_INCREMENT PRIMARY KEY,
          album_id INT NOT NULL,
          gallery_id INT NOT NULL,
          added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_album_photo (album_id, gallery_id),
          KEY idx_ap_album (album_id),
          KEY idx_ap_gallery (gallery_id),
          CONSTRAINT fk_ap_album FOREIGN KEY (album_id) REFERENCES photo_albums(album_id) ON DELETE CASCADE,
          CONSTRAINT fk_ap_gallery FOREIGN KEY (gallery_id) REFERENCES user_gallery(gallery_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      console.log('✅ Gallery tables ready');
    } catch (e) {
      console.error('Gallery table init error:', e.message);
    }
  })();

  // Авто-создание таблицы закладок
  (async () => {
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS bookmarks (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          post_id INT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY unique_bookmark (user_id, post_id),
          KEY idx_bm_user (user_id),
          KEY idx_bm_post (post_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      console.log('✅ Bookmarks table ready');
    } catch (e) {
      console.error('Bookmarks table init error:', e.message);
    }
  })();

  // Авто-создание таблицы закладок фотографий
  (async () => {
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS gallery_bookmarks (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          gallery_id INT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_gallery_bookmark (user_id, gallery_id),
          KEY idx_gbm_user (user_id),
          KEY idx_gbm_gallery (gallery_id),
          CONSTRAINT fk_gbm_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
          CONSTRAINT fk_gbm_gallery FOREIGN KEY (gallery_id) REFERENCES user_gallery(gallery_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      console.log('✅ Gallery bookmarks table ready');
    } catch (e) {
      console.error('Gallery bookmarks table init error:', e.message);
    }
  })();

  // Авто-создание таблицы просмотров постов
  (async () => {
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS post_views (
          id INT AUTO_INCREMENT PRIMARY KEY,
          post_id INT NOT NULL,
          user_id INT NOT NULL,
          viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_post_view (post_id, user_id),
          KEY idx_pv_post (post_id),
          KEY idx_pv_user (user_id),
          CONSTRAINT fk_pv_post FOREIGN KEY (post_id) REFERENCES posts(post_id) ON DELETE CASCADE,
          CONSTRAINT fk_pv_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      console.log('✅ Post views table ready');
    } catch (e) {
      console.error('Post views table init error:', e.message);
    }
  })();

  // Авто-создание таблицы просмотров фотографий
  (async () => {
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS gallery_views (
          id INT AUTO_INCREMENT PRIMARY KEY,
          gallery_id INT NOT NULL,
          user_id INT NOT NULL,
          viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE KEY uniq_gallery_view (gallery_id, user_id),
          KEY idx_gv_gallery (gallery_id),
          KEY idx_gv_user (user_id),
          CONSTRAINT fk_gv_gallery FOREIGN KEY (gallery_id) REFERENCES user_gallery(gallery_id) ON DELETE CASCADE,
          CONSTRAINT fk_gv_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      console.log('✅ Gallery views table ready');
    } catch (e) {
      console.error('Gallery views table init error:', e.message);
    }
  })();

  // GET /api/users/:userId/gallery?limit=50&offset=0&viewerId=X — полная галерея
  // (переопределяем существующий, добавляя лайки, комментарии и offset)
  app.get('/api/gallery/full/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const limit = Math.min(parseInt(req.query.limit) || 50, 100);
      const offset = parseInt(req.query.offset) || 0;
      const viewerId = parseInt(req.query.viewerId) || 0;

      if (!userId || isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }
      const uid = parseInt(userId);

      const [photos] = await db.execute(`
        SELECT
          g.gallery_id,
          g.user_id,
          g.image_url,
          g.thumbnail_url,
          g.description,
          g.created_at,
          u.name AS user_name,
          u.avatar_url AS user_avatar,
          (SELECT COUNT(*) FROM gallery_likes gl WHERE gl.gallery_id = g.gallery_id) AS likes_count,
          (SELECT COUNT(*) FROM gallery_comments gc WHERE gc.gallery_id = g.gallery_id) AS comments_count,
          (SELECT COUNT(*) FROM gallery_views gv WHERE gv.gallery_id = g.gallery_id AND gv.user_id <> g.user_id) AS views_count,
          ${viewerId ? `(SELECT COUNT(*) > 0 FROM gallery_likes gl2 WHERE gl2.gallery_id = g.gallery_id AND gl2.user_id = ${viewerId})` : '0'} AS is_liked,
          ${viewerId ? `(SELECT COUNT(*) > 0 FROM gallery_bookmarks gb WHERE gb.gallery_id = g.gallery_id AND gb.user_id = ${viewerId})` : '0'} AS is_bookmarked
        FROM user_gallery g
        JOIN users u ON u.user_id = g.user_id
        WHERE g.user_id = ?
        ORDER BY g.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `, [uid]);

      const [[{ total }]] = await db.execute(
        'SELECT COUNT(*) AS total FROM user_gallery WHERE user_id = ?', [uid]
      );

      res.json({ photos, total, limit, offset });
    } catch (error) {
      console.error('Gallery full fetch error:', error);
      res.status(500).json({ error: 'Ошибка загрузки галереи' });
    }
  });

  // GET /api/gallery/feed?limit=100&offset=0&viewerId=X — фотографии всех пользователей
  app.get('/api/gallery/feed', async (req, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit) || 100, 300);
      const offset = parseInt(req.query.offset) || 0;
      const viewerId = parseInt(req.query.viewerId) || 0;

      const [photos] = await db.execute(`
        SELECT
          g.gallery_id,
          g.user_id,
          g.image_url,
          g.thumbnail_url,
          g.description,
          g.created_at,
          u.name AS user_name,
          u.avatar_url AS user_avatar,
          (SELECT COUNT(*) FROM gallery_likes gl WHERE gl.gallery_id = g.gallery_id) AS likes_count,
          (SELECT COUNT(*) FROM gallery_comments gc WHERE gc.gallery_id = g.gallery_id) AS comments_count,
          (SELECT COUNT(*) FROM gallery_views gv WHERE gv.gallery_id = g.gallery_id AND gv.user_id <> g.user_id) AS views_count,
          ${viewerId ? `(SELECT COUNT(*) > 0 FROM gallery_likes gl2 WHERE gl2.gallery_id = g.gallery_id AND gl2.user_id = ${viewerId})` : '0'} AS is_liked,
          ${viewerId ? `(SELECT COUNT(*) > 0 FROM gallery_bookmarks gb WHERE gb.gallery_id = g.gallery_id AND gb.user_id = ${viewerId})` : '0'} AS is_bookmarked
        FROM user_gallery g
        JOIN users u ON u.user_id = g.user_id
        ORDER BY g.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `);

      const [[{ total }]] = await db.execute('SELECT COUNT(*) AS total FROM user_gallery');

      res.json({ photos, total, limit, offset });
    } catch (error) {
      console.error('Gallery feed fetch error:', error);
      res.status(500).json({ error: 'Ошибка загрузки общей галереи' });
    }
  });

  // GET /api/gallery/:photoId — одно фото с комментариями
  app.get('/api/gallery/:photoId', async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const viewerId = parseInt(req.query.viewerId) || 0;

      const [[photo]] = await db.execute(`
        SELECT
          g.gallery_id, g.user_id, g.image_url, g.thumbnail_url, g.description, g.created_at,
          u.name AS user_name, u.avatar_url AS user_avatar,
          (SELECT COUNT(*) FROM gallery_likes gl WHERE gl.gallery_id = g.gallery_id) AS likes_count,
          (SELECT COUNT(*) FROM gallery_comments gc WHERE gc.gallery_id = g.gallery_id) AS comments_count,
          (SELECT COUNT(*) FROM gallery_views gv WHERE gv.gallery_id = g.gallery_id AND gv.user_id <> g.user_id) AS views_count,
          ${viewerId ? `(SELECT COUNT(*) > 0 FROM gallery_likes gl2 WHERE gl2.gallery_id = g.gallery_id AND gl2.user_id = ${viewerId})` : '0'} AS is_liked,
          ${viewerId ? `(SELECT COUNT(*) > 0 FROM gallery_bookmarks gb WHERE gb.gallery_id = g.gallery_id AND gb.user_id = ${viewerId})` : '0'} AS is_bookmarked
        FROM user_gallery g
        JOIN users u ON u.user_id = g.user_id
        WHERE g.gallery_id = ?
      `, [photoId]);

      if (!photo) return res.status(404).json({ error: 'Фото не найдено' });

      const [comments] = await db.execute(`
        SELECT gc.comment_id, gc.user_id, gc.content, gc.created_at,
               u.name AS user_name, u.avatar_url AS user_avatar
        FROM gallery_comments gc
        JOIN users u ON u.user_id = gc.user_id
        WHERE gc.gallery_id = ?
        ORDER BY gc.created_at ASC
      `, [photoId]);

      res.json({ ...photo, is_liked: !!photo.is_liked, comments });
    } catch (error) {
      console.error('Gallery photo fetch error:', error);
      res.status(500).json({ error: 'Ошибка загрузки фото' });
    }
  });

  // POST /api/gallery/:photoId/like — переключить лайк
  app.post('/api/gallery/:photoId/like', async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const { user_id } = req.body;

      if (!user_id) return res.status(400).json({ error: 'user_id обязателен' });

      const [[existing]] = await db.execute(
        'SELECT like_id FROM gallery_likes WHERE gallery_id = ? AND user_id = ?',
        [photoId, user_id]
      );

      if (existing) {
        await db.execute('DELETE FROM gallery_likes WHERE gallery_id = ? AND user_id = ?', [photoId, user_id]);
      } else {
        await db.execute('INSERT INTO gallery_likes (gallery_id, user_id) VALUES (?, ?)', [photoId, user_id]);
      }

      const [[{ likes_count }]] = await db.execute(
        'SELECT COUNT(*) AS likes_count FROM gallery_likes WHERE gallery_id = ?', [photoId]
      );

      res.json({ liked: !existing, likes_count });
    } catch (error) {
      console.error('Gallery like error:', error);
      res.status(500).json({ error: 'Ошибка лайка' });
    }
  });

  // POST /api/gallery/:photoId/view — зафиксировать просмотр фото
  app.post('/api/gallery/:photoId/view', async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const { user_id } = req.body;

      if (!photoId || !user_id) {
        return res.status(400).json({ error: 'photoId и user_id обязательны' });
      }

      const [[photo]] = await db.execute(
        'SELECT gallery_id, user_id FROM user_gallery WHERE gallery_id = ? LIMIT 1',
        [photoId]
      );

      if (!photo) {
        return res.status(404).json({ error: 'Фото не найдено' });
      }

      if (parseInt(photo.user_id) !== parseInt(user_id)) {
        const [existingView] = await db.execute(
          'SELECT id FROM gallery_views WHERE gallery_id = ? AND user_id = ? LIMIT 1',
          [photoId, user_id]
        );

        if (existingView.length === 0) {
          await db.execute(
            'INSERT INTO gallery_views (gallery_id, user_id) VALUES (?, ?)',
            [photoId, user_id]
          );
        }
      }

      const [[viewsRow]] = await db.execute(
        'SELECT COUNT(*) as views_count FROM gallery_views WHERE gallery_id = ? AND user_id <> ?',
        [photoId, photo.user_id]
      );

      res.json({
        success: true,
        views_count: viewsRow?.views_count || 0
      });
    } catch (error) {
      console.error('Gallery view error:', error);
      res.status(500).json({ error: 'Ошибка фиксации просмотра фото' });
    }
  });

  // GET /api/gallery/:photoId/comments — комментарии к фото
  app.get('/api/gallery/:photoId/comments', async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const [comments] = await db.execute(`
        SELECT gc.comment_id, gc.user_id, gc.content, gc.created_at,
               u.name AS user_name, u.avatar_url AS user_avatar
        FROM gallery_comments gc
        JOIN users u ON u.user_id = gc.user_id
        WHERE gc.gallery_id = ?
        ORDER BY gc.created_at ASC
      `, [photoId]);
      res.json(comments);
    } catch (error) {
      console.error('Gallery comments fetch error:', error);
      res.status(500).json({ error: 'Ошибка загрузки комментариев' });
    }
  });

  // POST /api/gallery/:photoId/comments — добавить комментарий
  app.post('/api/gallery/:photoId/comments', async (req, res) => {
    try {
      const photoId = parseInt(req.params.photoId);
      const { user_id, content } = req.body;

      if (!user_id || !content?.trim()) {
        return res.status(400).json({ error: 'user_id и content обязательны' });
      }

      const [result] = await db.execute(
        'INSERT INTO gallery_comments (gallery_id, user_id, content) VALUES (?, ?, ?)',
        [photoId, user_id, content.trim()]
      );

      const [[comment]] = await db.execute(`
        SELECT gc.comment_id, gc.user_id, gc.content, gc.created_at,
               u.name AS user_name, u.avatar_url AS user_avatar
        FROM gallery_comments gc
        JOIN users u ON u.user_id = gc.user_id
        WHERE gc.comment_id = ?
      `, [result.insertId]);

      res.json(comment);
    } catch (error) {
      console.error('Gallery comment add error:', error);
      res.status(500).json({ error: 'Ошибка добавления комментария' });
    }
  });

  // DELETE /api/gallery/:photoId/comments/:commentId
  app.delete('/api/gallery/:photoId/comments/:commentId', async (req, res) => {
    try {
      const { commentId } = req.params;
      const { user_id } = req.body;

      const [[comment]] = await db.execute(
        'SELECT * FROM gallery_comments WHERE comment_id = ? AND user_id = ?',
        [commentId, user_id]
      );
      if (!comment) return res.status(404).json({ error: 'Комментарий не найден или нет прав' });

      await db.execute('DELETE FROM gallery_comments WHERE comment_id = ?', [commentId]);
      res.json({ message: 'Удалено' });
    } catch (error) {
      console.error('Gallery comment delete error:', error);
      res.status(500).json({ error: 'Ошибка удаления комментария' });
    }
  });

  // POST /api/albums — создать альбом
  app.post('/api/albums', async (req, res) => {
    try {
      const { user_id, title, description = '', is_private = false } = req.body;

      if (!user_id || !title || !String(title).trim()) {
        return res.status(400).json({ error: 'user_id и title обязательны' });
      }

      const [result] = await db.execute(
        'INSERT INTO photo_albums (user_id, title, description, is_private) VALUES (?, ?, ?, ?)',
        [user_id, String(title).trim(), String(description || '').trim(), is_private ? 1 : 0]
      );

      const [[album]] = await db.execute(`
        SELECT
          a.album_id,
          a.user_id,
          a.title,
          a.description,
          a.is_private,
          a.created_at,
          a.updated_at,
          0 AS photo_count,
          NULL AS cover_image_url
        FROM photo_albums a
        WHERE a.album_id = ?
      `, [result.insertId]);

      res.status(201).json(album);
    } catch (error) {
      console.error('Album create error:', error);
      res.status(500).json({ error: 'Ошибка создания альбома' });
    }
  });

  // GET /api/users/:userId/albums — список альбомов пользователя
  app.get('/api/users/:userId/albums', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const viewerId = parseInt(req.query.viewerId) || 0;

      if (!userId || Number.isNaN(userId)) {
        return res.status(400).json({ error: 'Некорректный userId' });
      }

      const visibilityFilter = viewerId === userId ? '' : 'AND a.is_private = 0';

      const [albums] = await db.execute(`
        SELECT
          a.album_id,
          a.user_id,
          a.title,
          a.description,
          a.is_private,
          a.created_at,
          a.updated_at,
          COUNT(ap.gallery_id) AS photo_count,
          (
            SELECT g.image_url
            FROM album_photos ap2
            JOIN user_gallery g ON g.gallery_id = ap2.gallery_id
            WHERE ap2.album_id = a.album_id
            ORDER BY ap2.added_at DESC
            LIMIT 1
          ) AS cover_image_url
        FROM photo_albums a
        LEFT JOIN album_photos ap ON ap.album_id = a.album_id
        WHERE a.user_id = ? ${visibilityFilter}
        GROUP BY a.album_id
        ORDER BY a.created_at DESC
      `, [userId]);

      res.json({ albums });
    } catch (error) {
      console.error('Albums fetch error:', error);
      res.status(500).json({ error: 'Ошибка загрузки альбомов' });
    }
  });

  // DELETE /api/albums/:albumId — удалить альбом (только владелец)
  app.delete('/api/albums/:albumId', async (req, res) => {
    try {
      const albumId = parseInt(req.params.albumId);
      const { user_id } = req.body;

      if (!albumId || Number.isNaN(albumId) || !user_id) {
        return res.status(400).json({ error: 'albumId и user_id обязательны' });
      }

      const [[album]] = await db.execute(
        'SELECT album_id FROM photo_albums WHERE album_id = ? AND user_id = ?',
        [albumId, user_id]
      );

      if (!album) {
        return res.status(404).json({ error: 'Альбом не найден или нет прав' });
      }

      await db.execute('DELETE FROM photo_albums WHERE album_id = ?', [albumId]);
      res.json({ message: 'Альбом удалён' });
    } catch (error) {
      console.error('Album delete error:', error);
      res.status(500).json({ error: 'Ошибка удаления альбома' });
    }
  });

  // ===== END GALLERY EXTRA ENDPOINTS =====

  // API для обновления статуса
  app.put('/api/users/status', async (req, res) => {
    try {
      const { user_id, status, status_message } = req.body;
      
      await db.execute(
        `UPDATE users SET user_status = ?, status_message = ?, last_activity = NOW() 
        WHERE user_id = ?`,
        [status, status_message, user_id]
      );

      // Отправляем обновление через WebSocket
      const [contacts] = await db.execute(`
        SELECT DISTINCT cp.user_id 
        FROM chat_participants cp 
        WHERE cp.chat_id IN (
          SELECT chat_id FROM chat_participants WHERE user_id = ?
        ) AND cp.user_id != ?
      `, [user_id, user_id]);
      
      contacts.forEach(contact => {
        const contactSocketId = activeUsers.get(contact.user_id.toString());
        if (contactSocketId) {
          io.to(contactSocketId).emit('contact_status_updated', {
            user_id: parseInt(user_id),
            status,
            status_message,
            last_activity: new Date().toISOString()
          });
        }
      });

      res.json({ success: true, status, status_message });
    } catch (error) {
      console.error('Ошибка обновления статуса:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // API для обновления статуса пользователя
  app.put('/api/users/status', async (req, res) => {
    try {
      const { user_id, status, status_message } = req.body;
      
      await db.execute(
        `UPDATE users SET user_status = ?, status_message = ?, last_activity = NOW() 
        WHERE user_id = ?`,
        [status, status_message, user_id]
      );

      // Отправляем обновление статуса через WebSocket
      const userSocketId = activeUsers.get(user_id.toString());
      if (userSocketId) {
        io.to(userSocketId).emit('user_status_updated', {
          user_id: parseInt(user_id),
          status,
          status_message
        });
      }

      // Уведомляем всех пользователей в чатах с этим пользователем
      const [chats] = await db.execute(
        `SELECT DISTINCT cp.chat_id 
        FROM chat_participants cp 
        WHERE cp.user_id != ? AND cp.chat_id IN (
          SELECT chat_id FROM chat_participants WHERE user_id = ?
        )`,
        [user_id, user_id]
      );

      // ПРАВИЛЬНО - так должно быть:
  for (const chat of chats) {
    const [participants] = await db.execute(
      'SELECT user_id FROM chat_participants WHERE chat_id = ?',
      [chat.chat_id]
    );
    
    for (const participant of participants) {
      const participantSocketId = activeUsers.get(participant.user_id.toString());
      if (participantSocketId) {
        io.to(participantSocketId).emit('contact_status_updated', {
          user_id: parseInt(user_id),
          status,
          status_message
        });
      }
    }
  }

      res.json({ success: true, status, status_message });
    } catch (error) {
      console.error('Ошибка обновления статуса:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });


  setInterval(async () => {
    try {
      // Меняем статус на "away" после 5 минут бездействия
      const [inactiveUsers] = await db.execute(
        `SELECT user_id FROM users 
        WHERE is_online = TRUE 
        AND user_status = 'online' 
        AND last_activity < DATE_SUB(NOW(), INTERVAL 5 MINUTE)`
      );

      for (const user of inactiveUsers) {
        await db.execute(
          'UPDATE users SET user_status = "away" WHERE user_id = ?',
          [user.user_id]
        );

        // Уведомляем контактов
        const [contacts] = await db.execute(`
          SELECT DISTINCT cp.user_id 
          FROM chat_participants cp 
          WHERE cp.chat_id IN (
            SELECT chat_id FROM chat_participants WHERE user_id = ?
          ) AND cp.user_id != ?
        `, [user.user_id, user.user_id]);
        
        contacts.forEach(contact => {
          const contactSocketId = activeUsers.get(contact.user_id.toString());
          if (contactSocketId) {
            io.to(contactSocketId).emit('contact_status_updated', {
              user_id: user.user_id,
              status: 'away',
              last_activity: new Date().toISOString()
            });
          }
        });
      }
    } catch (error) {
      console.error('Ошибка автоматического обновления статусов:', error);
    }
  }, 60000); // Проверка каждую минуту

        app.post('/api/users/status', async (req, res) => {
          try {
            const { userIds } = req.body;
            
            if (!Array.isArray(userIds) || userIds.length === 0) {
              return res.status(400).json({ error: 'Список ID пользователей обязателен' });
            }

            const placeholders = userIds.map(() => '?').join(',');
            const [users] = await db.execute(
              `SELECT user_id, is_online, last_seen FROM users WHERE user_id IN (${placeholders})`,
              userIds
            );

            res.json(users);
          } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Database error' });
          }
        });

        app.post('/users/check-email', async (req, res) => {
          try {
            const { email } = req.body;
            
            if (!email) {
              return res.status(400).json({ error: 'Email обязателен' });
            }

            const [users] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
            
            res.json({ 
              exists: users.length > 0,
              is_confirmed: users.length > 0 ? users[0].is_confirmed : false
            });

          } catch (error) {
            console.error('Ошибка проверки email:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
          }
        });

        app.post('/users', async (req, res) => {
          try {
            const { name, surname, nick, email, password, categories } = req.body;
            
            if (!name || !surname || !email || !password) {
              return res.status(400).json({ error: 'Все обязательные поля должны быть заполнены' });
            }

            if (password.length < 6) {
              return res.status(400).json({ error: 'Пароль должен содержать минимум 6 символов' });
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
              return res.status(400).json({ error: 'Некорректный формат email' });
            }

            
            const [existingUsers] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
            if (existingUsers.length > 0) {
              return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
            }

          
            const connection = await db.getConnection();
            await connection.beginTransaction();

            try {
              // ВРЕМЕННО: Регистрация без подтверждения email из-за проблем с SMTP
              const [result] = await connection.execute(
                'INSERT INTO users (name, surname, nick, email, password, is_confirmed) VALUES (?, ?, ?, ?, ?, ?)',
                [name, surname, nick, email, password, true] // Сразу подтверждаем
              );

              const userId = result.insertId;

              
              if (categories && Array.isArray(categories) && categories.length > 0) {
                
                const placeholders = categories.map(() => '?').join(',');
                const [existingCategories] = await connection.execute(
                  `SELECT category_id FROM categories WHERE category_id IN (${placeholders})`,
                  categories
                );

                const validCategoryIds = existingCategories.map(cat => cat.category_id);
                
                if (validCategoryIds.length > 0) {
                  // Исправленный способ массовой вставки
                  const values = validCategoryIds.map(categoryId => [userId, categoryId]);
                  const valuePlaceholders = values.map(() => '(?, ?)').join(',');
                  const flatValues = values.flat();
                  
                  await connection.execute(
                    `INSERT INTO user_categories (user_id, category_id) VALUES ${valuePlaceholders}`,
                    flatValues
                  );
                }
              }

              console.log('⚠️ ВНИМАНИЕ: Email подтверждение временно отключено из-за проблем с SMTP');
              console.log('Пользователь зарегистрирован с автоматическим подтверждением:', email);

              // Фиксируем транзакцию
              await connection.commit();

              // Получаем данные созданного пользователя (без пароля)
              const [newUser] = await db.execute(
                'SELECT user_id, name, surname, nick, email, role, created_at FROM users WHERE user_id = ?',
                [userId]
              );

              // Получаем категории пользователя
              const [userCategories] = await db.execute(
                `SELECT c.category_id, c.name, c.icon 
                FROM user_categories uc 
                JOIN categories c ON uc.category_id = c.category_id 
                WHERE uc.user_id = ?`,
                [userId]
              );

              const userData = {
                ...newUser[0],
                categories: userCategories
              };

              res.status(201).json({ 
                message: 'Регистрация успешна! Вы можете войти в систему.',
                user_id: userId,
                email: email,
                requires_confirmation: false, // Подтверждение не требуется
                user: userData
              });

            } catch (error) {
              // Откатываем транзакцию в случае ошибки
              await connection.rollback();
              throw error;
            } finally {
              connection.release();
            }

          } catch(error) {
            console.error('Database error:', error);
            
            if (error.code === 'ER_DUP_ENTRY' || error.errno === 1062) {
              return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
            }
            
            res.status(500).json({ error: 'Внутренняя ошибка сервера: ' + error.message });
          }
        });

        app.post('/auth/login', async (req, res) => {
          try {
            const { login, username, nick, password } = req.body;
            const identifier = login || username || nick;

            if (!identifier || !password) {
              return res.status(400).json({ error: 'Логин и пароль обязательны' });
            }

            const [users] = await db.execute(
              'SELECT user_id, name, surname, nick, email, password, role, is_confirmed FROM users WHERE nick = ? OR email = ?',
              [identifier, identifier]
            );

            if (users.length === 0) {
              return res.status(401).json({ error: 'Пользователь не найден' });
            }

            const user = users[0];

            if (user.password !== password) {
              return res.status(401).json({ error: 'Неверный пароль' });
            }

            const { password: _, ...userWithoutPassword } = user;
            
            await db.execute(
              'UPDATE users SET is_online = TRUE, last_seen = NOW() WHERE user_id = ?',
              [user.user_id]
            );

            res.json({ 
              ...userWithoutPassword,
              message: 'Вход выполнен успешно'
            });

          } catch (error) {
            console.error('Ошибка входа:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
          }
        });

        app.get('/auth/me', async (req, res) => {
          try {
            const userId = req.query.userId;

            if (!userId) {
              return res.status(400).json({ error: 'ID пользователя обязателен' });
            }

            const [users] = await db.execute(
              'SELECT user_id, name, surname, nick, email, role, created_at, is_online, last_seen FROM users WHERE user_id = ?',
              [userId]
            );

            if (users.length === 0) {
              return res.status(404).json({ error: 'Пользователь не найден' });
            }

            res.json(users[0]);
          } catch (error) {
            console.error('Ошибка проверки аутентификации:', error);
            res.status(500).json({ error: 'Внутренняя ошибка сервера' });
          }
        });

        app.get('/users/search/:query', async (req, res) => {
          try {
            const searchQuery = `%${req.params.query}%`;
            console.log('Search query:', req.params.query);
            
            const [users] = await db.execute(
              'SELECT user_id, name, email, is_online, last_seen FROM users WHERE name LIKE ? OR email LIKE ?',
              [searchQuery, searchQuery]
            );

            console.log('Search results:', users.length, 'users found');
            res.json(users);
          } catch(error) {
            console.error('Search error:', error);
            res.status(500).json({error: 'Database error', details: error.message});
          }
        });

        // =========================== API ДЛЯ СОЦИАЛЬНЫХ ФУНКЦИЙ ============================
        // В server.js обновите endpoint для получения постов
  app.get('/api/posts', async (req, res) => {
    try {
      const { page = 1, limit = 10, user_id } = req.query;
      
      let query = `
        SELECT p.*, u.name as author_name, u.email as author_email
        FROM posts p
        JOIN users u ON p.user_id = u.user_id
        WHERE p.is_published = TRUE AND p.is_public = TRUE
      `;
      
      let params = [];
      
      console.log('Executing posts query:', query);
      console.log('With params:', params);
      
      query += ' ORDER BY p.created_at DESC';

      const limitNum = parseInt(limit) || 10;
      const pageNum = parseInt(page) || 1;
      const offset = (pageNum - 1) * limitNum;
      
      query += ` LIMIT ${limitNum} OFFSET ${offset}`;

      console.log('Executing posts query:', query);
      console.log('With params:', params);

      const [posts] = await db.execute(query, params);
      
      console.log(`Found ${posts.length} posts in database`);
      console.log('Sample posts:', posts.slice(0, 2));

      const postsWithCounts = await Promise.all(
        posts.map(async (post) => {
          try {
            const [likes] = await db.execute(
              'SELECT COUNT(*) as count FROM post_likes WHERE post_id = ?',
              [post.post_id]
            );

            const [comments] = await db.execute(
              'SELECT COUNT(*) as count FROM comments WHERE post_id = ?',
              [post.post_id]
            );

            const [views] = await db.execute(
              'SELECT COUNT(*) as count FROM post_views WHERE post_id = ? AND user_id <> ?',
              [post.post_id, post.user_id]
            );

            // Получаем все изображения для поста
            const [postImages] = await db.execute(
              'SELECT image_url FROM post_images WHERE post_id = ? ORDER BY image_order',
              [post.post_id]
            );

            let is_liked = false;
            let is_bookmarked = false;
            if (user_id && user_id !== 'undefined' && user_id !== 'null') {
              const [userLike] = await db.execute(
                'SELECT 1 as is_liked FROM post_likes WHERE post_id = ? AND user_id = ?',
                [post.post_id, user_id]
              );
              is_liked = userLike.length > 0;

              const [userBookmark] = await db.execute(
                'SELECT 1 as is_bookmarked FROM bookmarks WHERE post_id = ? AND user_id = ?',
                [post.post_id, user_id]
              );
              is_bookmarked = userBookmark.length > 0;
            }

            return {
              ...post,
              likes_count: likes[0]?.count || 0,
              comments_count: comments[0]?.count || 0,
              views_count: views[0]?.count || 0,
              is_liked: is_liked,
              is_bookmarked: is_bookmarked,
              images: postImages.map(img => img.image_url) // добавляем массив изображений
            };
          } catch (error) {
            console.error(`Error processing post ${post.post_id}:`, error);
            return {
              ...post,
              likes_count: 0,
              comments_count: 0,
              views_count: 0,
              is_liked: false,
              is_bookmarked: false,
              images: [] // пустой массив в случае ошибки
            };
          }
        })
      );

      res.json(postsWithCounts);
    } catch (error) {
      console.error('Error loading posts:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  app.get('/api/bookmarks', async (req, res) => {
    try {
      const { user_id } = req.query;

      if (!user_id) {
        return res.status(400).json({ error: 'user_id обязателен' });
      }

      const [postBookmarks] = await db.execute(`
        SELECT
          CONCAT('post-', b.id) AS bookmark_id,
          b.id AS bookmark_db_id,
          CASE
            WHEN (
              p.image_url LIKE '%/uploads/videos/%' OR
              EXISTS (
                SELECT 1
                FROM post_images pi
                WHERE pi.post_id = p.post_id
                  AND (
                    pi.image_url LIKE '%/uploads/videos/%' OR
                    pi.image_url REGEXP '\\.(mp4|mov|avi|mkv|webm|m4v|ogg)(\\?|#|$)'
                  )
              )
            ) THEN 'video'
            ELSE 'post'
          END AS bookmark_type,
          p.post_id AS entity_id,
          b.user_id,
          b.post_id,
          p.user_id AS owner_user_id,
          b.created_at AS bookmarked_at,
          p.title AS post_title,
          p.content AS post_content,
          p.image_url,
          p.created_at AS post_created_at,
          p.category_id,
          COALESCE(c.name, CONCAT('Категория #', p.category_id)) AS post_category,
          u.name AS post_author_name,
          u.avatar_url AS post_author_avatar,
          (SELECT COUNT(*) FROM post_views pv WHERE pv.post_id = p.post_id AND pv.user_id <> p.user_id) AS post_views,
          (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.post_id) AS post_likes,
          (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.post_id) AS post_comments
        FROM bookmarks b
        JOIN posts p ON p.post_id = b.post_id
        JOIN users u ON u.user_id = p.user_id
        LEFT JOIN categories c ON c.category_id = p.category_id
        WHERE b.user_id = ?
      `, [user_id]);

      const [photoBookmarks] = await db.execute(`
        SELECT
          CONCAT('photo-', gb.id) AS bookmark_id,
          gb.id AS bookmark_db_id,
          'photo' AS bookmark_type,
          gb.gallery_id AS entity_id,
          gb.user_id,
          NULL AS post_id,
          g.user_id AS owner_user_id,
          gb.created_at AS bookmarked_at,
          COALESCE(NULLIF(TRIM(g.description), ''), 'Фотография') AS post_title,
          g.description AS post_content,
          g.image_url,
          g.created_at AS post_created_at,
          NULL AS category_id,
          'Фотографии' AS post_category,
          u.name AS post_author_name,
          u.avatar_url AS post_author_avatar,
          (SELECT COUNT(*) FROM gallery_views gv WHERE gv.gallery_id = g.gallery_id AND gv.user_id <> g.user_id) AS post_views,
          (SELECT COUNT(*) FROM gallery_likes gl WHERE gl.gallery_id = g.gallery_id) AS post_likes,
          (SELECT COUNT(*) FROM gallery_comments gc WHERE gc.gallery_id = g.gallery_id) AS post_comments
        FROM gallery_bookmarks gb
        JOIN user_gallery g ON g.gallery_id = gb.gallery_id
        JOIN users u ON u.user_id = g.user_id
        WHERE gb.user_id = ?
      `, [user_id]);

      const bookmarks = [...postBookmarks, ...photoBookmarks]
        .sort((a, b) => new Date(b.bookmarked_at) - new Date(a.bookmarked_at));

      res.json(bookmarks);
    } catch (error) {
      console.error('Error loading bookmarks:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  app.post('/api/bookmarks', async (req, res) => {
    try {
      const { user_id, post_id, gallery_id } = req.body;

      if (!user_id || (!post_id && !gallery_id)) {
        return res.status(400).json({ error: 'user_id и post_id или gallery_id обязательны' });
      }

      if (gallery_id) {
        const [existingPhotoBookmark] = await db.execute(
          'SELECT id FROM gallery_bookmarks WHERE user_id = ? AND gallery_id = ?',
          [user_id, gallery_id]
        );

        if (existingPhotoBookmark.length > 0) {
          await db.execute(
            'DELETE FROM gallery_bookmarks WHERE user_id = ? AND gallery_id = ?',
            [user_id, gallery_id]
          );

          return res.json({
            is_bookmarked: false,
            bookmark_type: 'photo',
            message: 'Фото удалено из закладок'
          });
        }

        const [photoResult] = await db.execute(
          'INSERT INTO gallery_bookmarks (user_id, gallery_id) VALUES (?, ?)',
          [user_id, gallery_id]
        );

        return res.json({
          bookmark_id: `photo-${photoResult.insertId}`,
          is_bookmarked: true,
          bookmark_type: 'photo',
          message: 'Фото добавлено в закладки'
        });
      }

      const [existing] = await db.execute(
        'SELECT id FROM bookmarks WHERE user_id = ? AND post_id = ?',
        [user_id, post_id]
      );

      if (existing.length > 0) {
        await db.execute(
          'DELETE FROM bookmarks WHERE user_id = ? AND post_id = ?',
          [user_id, post_id]
        );

        return res.json({
          is_bookmarked: false,
          message: 'Закладка удалена'
        });
      }

      const [result] = await db.execute(
        'INSERT INTO bookmarks (user_id, post_id) VALUES (?, ?)',
        [user_id, post_id]
      );

      res.json({
        bookmark_id: `post-${result.insertId}`,
        is_bookmarked: true,
        bookmark_type: 'post',
        message: 'Пост добавлен в закладки'
      });
    } catch (error) {
      console.error('Error toggling bookmark:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  app.delete('/api/bookmarks/:bookmarkId', async (req, res) => {
    try {
      const { bookmarkId } = req.params;
      const { user_id } = req.body;

      if (!user_id) {
        return res.status(400).json({ error: 'user_id обязателен' });
      }

      let result;

      if (String(bookmarkId).startsWith('photo-')) {
        const photoBookmarkId = String(bookmarkId).replace('photo-', '');
        [result] = await db.execute(
          'DELETE FROM gallery_bookmarks WHERE id = ? AND user_id = ?',
          [photoBookmarkId, user_id]
        );
      } else if (String(bookmarkId).startsWith('post-')) {
        const postBookmarkId = String(bookmarkId).replace('post-', '');
        [result] = await db.execute(
          'DELETE FROM bookmarks WHERE id = ? AND user_id = ?',
          [postBookmarkId, user_id]
        );
      } else {
        [result] = await db.execute(
          'DELETE FROM bookmarks WHERE id = ? AND user_id = ?',
          [bookmarkId, user_id]
        );
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Закладка не найдена' });
      }

      res.json({ success: true, message: 'Закладка удалена' });
    } catch (error) {
      console.error('Error deleting bookmark:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  app.delete('/api/bookmarks', async (req, res) => {
    try {
      const { user_id } = req.body;

      if (!user_id) {
        return res.status(400).json({ error: 'user_id обязателен' });
      }

      await db.execute('DELETE FROM bookmarks WHERE user_id = ?', [user_id]);
      await db.execute('DELETE FROM gallery_bookmarks WHERE user_id = ?', [user_id]);
      res.json({ success: true, message: 'Все закладки удалены' });
    } catch (error) {
      console.error('Error clearing bookmarks:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

        // Получение списка друзей
  app.get('/api/users/:userId/friends', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const [friends] = await db.execute(`
        SELECT 
          u.user_id,
          u.name,
          u.email,
          u.avatar_url,
          u.is_online,
          u.last_seen
        FROM friendships f
        JOIN users u ON (
          (f.user_id1 = ? AND u.user_id = f.user_id2) OR 
          (f.user_id2 = ? AND u.user_id = f.user_id1)
        )
        WHERE f.status = 'accepted'
        ORDER BY u.is_online DESC, u.name ASC
      `, [userId, userId]);

      res.json(friends);
    } catch (error) {
      console.error('Error loading friends:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Получение списка подписчиков
  app.get('/api/users/:userId/followers', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const [followers] = await db.execute(`
        SELECT 
          u.user_id,
          u.name,
          u.email,
          u.avatar_url,
          u.is_online,
          u.last_seen
        FROM followers f
        JOIN users u ON f.follower_id = u.user_id
        WHERE f.following_id = ?
        ORDER BY f.created_at DESC
      `, [userId]);

      res.json(followers);
    } catch (error) {
      console.error('Error loading followers:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Проверка статуса подписки
  app.get('/api/follow/check/:userId/:targetUserId', async (req, res) => {
    try {
      const { userId, targetUserId } = req.params;
      
      const [follows] = await db.execute(
        'SELECT 1 as is_following FROM followers WHERE follower_id = ? AND following_id = ?',
        [userId, targetUserId]
      );

      res.json({ is_following: follows.length > 0 });
    } catch (error) {
      console.error('Error checking follow status:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

  // Подписка/отписка
  app.post('/api/follow/:targetUserId', async (req, res) => {
    try {
      const { targetUserId } = req.params;
      const { userId } = req.body;

      const [existing] = await db.execute(
        'SELECT * FROM followers WHERE follower_id = ? AND following_id = ?',
        [userId, targetUserId]
      );

      if (existing.length > 0) {
        // Отписка
        await db.execute(
          'DELETE FROM followers WHERE follower_id = ? AND following_id = ?',
          [userId, targetUserId]
        );
        res.json({ is_following: false, message: 'Отписался' });
      } else {
        // Подписка
        await db.execute(
          'INSERT INTO followers (follower_id, following_id) VALUES (?, ?)',
          [userId, targetUserId]
        );
        res.json({ is_following: true, message: 'Подписался' });
      }
    } catch (error) {
      console.error('Error following user:', error);
      res.status(500).json({ error: 'Database error' });
    }
  });

        app.post('/api/posts/:postId/like', async (req, res) => {
          try {
            const { postId } = req.params;
            const { user_id } = req.body;
            
            if (!postId || !user_id) {
              return res.status(400).json({ error: 'Отсутствуют обязательные параметры' });
            }

            const [existingLikes] = await db.execute(
              'SELECT * FROM post_likes WHERE post_id = ? AND user_id = ?',
              [postId, user_id]
            );

            let is_liked;
            let likes_count;

            if (existingLikes.length > 0) {
              await db.execute(
                'DELETE FROM post_likes WHERE post_id = ? AND user_id = ?',
                [postId, user_id]
              );
              
              await db.execute(
                'UPDATE posts SET likes_count = GREATEST(0, likes_count - 1) WHERE post_id = ?',
                [postId]
              );

              is_liked = false;
              
              const [postResult] = await db.execute(
                'SELECT likes_count FROM posts WHERE post_id = ?',
                [postId]
              );
              likes_count = postResult[0]?.likes_count || 0;
            } else {
              await db.execute(
                'INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)',
                [postId, user_id]
              );
              
              await db.execute(
                'UPDATE posts SET likes_count = likes_count + 1 WHERE post_id = ?',
                [postId]
              );

              is_liked = true;
              
              const [postResult] = await db.execute(
                'SELECT likes_count FROM posts WHERE post_id = ?',
                [postId]
              );
              likes_count = postResult[0]?.likes_count || 0;

              const [posts] = await db.execute(
                'SELECT user_id FROM posts WHERE post_id = ?',
                [postId]
              );
              
              if (posts.length > 0 && posts[0].user_id !== user_id) {
                await db.execute(
                  'INSERT INTO notifications (user_id, from_user_id, type, post_id) VALUES (?, ?, "like", ?)',
                  [posts[0].user_id, user_id, postId]
                );
              }
            }

            res.json({ 
              post_id: parseInt(postId),
              user_id: parseInt(user_id),
              is_liked,
              likes_count
            });

          } catch (error) {
            console.error('Ошибка лайка через REST:', error);
            res.status(500).json({ error: 'Не удалось обработать лайк' });
          }
        });

        app.post('/api/posts/:postId/view', async (req, res) => {
          try {
            const { postId } = req.params;
            const { user_id } = req.body;

            if (!postId || !user_id) {
              return res.status(400).json({ error: 'Отсутствуют обязательные параметры' });
            }

            const [[post]] = await db.execute(
              'SELECT post_id, user_id FROM posts WHERE post_id = ? LIMIT 1',
              [postId]
            );

            if (!post) {
              return res.status(404).json({ error: 'Пост не найден' });
            }

            if (parseInt(post.user_id) !== parseInt(user_id)) {
              const [existingView] = await db.execute(
                'SELECT id FROM post_views WHERE post_id = ? AND user_id = ? LIMIT 1',
                [postId, user_id]
              );

              if (existingView.length === 0) {
                await db.execute(
                  'INSERT INTO post_views (post_id, user_id) VALUES (?, ?)',
                  [postId, user_id]
                );
              }
            }

            const [viewsResult] = await db.execute(
              'SELECT COUNT(*) as views_count FROM post_views WHERE post_id = ? AND user_id <> ?',
              [postId, post.user_id]
            );

            return res.json({
              success: true,
              views_count: viewsResult[0]?.views_count || 0
            });
          } catch (error) {
            console.error('Error tracking post view:', error);
            return res.status(500).json({ error: 'Database error: ' + error.message });
          }
        });

  // В server.js измените endpoint для создания постов
  app.post('/api/posts', upload.array('media', 5), async (req, res) => { // Используем upload.array вместо upload.single
    try {
      const { user_id, title, content, category_id, is_public = 'true' } = req.body;
      
      if (!user_id || !content) {
        return res.status(400).json({ error: 'user_id и content обязательны' });
      }

      // Обрабатываем массив файлов
      let image_urls = [];
      if (req.files && req.files.length > 0) {
        req.files.forEach(file => {
          const fileType = file.mimetype.startsWith('image/') ? 'images' : 
                          file.mimetype.startsWith('video/') ? 'videos' : 'files';
          const fileUrl = `/uploads/${fileType}/${file.filename}`;
          image_urls.push(fileUrl);
        });
      }

      const isPublicBool = is_public === 'false' ? false : true;
      const categoryId = category_id ? parseInt(category_id) : null;

      // Сохраняем первый URL изображения в image_url для обратной совместимости
      const firstImageUrl = image_urls.length > 0 ? image_urls[0] : null;

      const [result] = await db.execute(
        'INSERT INTO posts (user_id, title, content, image_url, category_id, is_public) VALUES (?, ?, ?, ?, ?, ?)',
        [
          parseInt(user_id), 
          title || content.substring(0, 100), 
          content, 
          firstImageUrl, // сохраняем первое изображение для совместимости
          categoryId, 
          isPublicBool ? 1 : 0
        ]
      );

      // Сохраняем все изображения в отдельную таблицу
      if (image_urls.length > 0) {
        for (const imageUrl of image_urls) {
          await db.execute(
            'INSERT INTO post_images (post_id, image_url, image_order) VALUES (?, ?, ?)',
            [result.insertId, imageUrl, image_urls.indexOf(imageUrl)]
          );
        }
      }

      const [posts] = await db.execute(`
        SELECT p.*, u.name as author_name, u.email as author_email 
        FROM posts p 
        JOIN users u ON p.user_id = u.user_id 
        WHERE p.post_id = ?
      `, [result.insertId]);

      const newPost = posts[0];

      // Получаем все изображения для поста
      const [postImages] = await db.execute(
        'SELECT image_url FROM post_images WHERE post_id = ? ORDER BY image_order',
        [result.insertId]
      );

      const postWithCounts = {
        ...newPost,
        likes_count: 0,
        comments_count: 0,
        is_liked: false,
        images: postImages.map(img => img.image_url) // добавляем массив изображений
      };

      // ИСПРАВЛЕНИЕ: Рассылаем новый пост ВСЕМ активным пользователям
      console.log('Broadcasting new post to all users:', postWithCounts.post_id);
      
      // Отправляем всем активным пользователям
      activeUsers.forEach((socketId, userId) => {
        io.to(socketId).emit('new_post', postWithCounts);
      });
      
      console.log(`Post broadcasted to ${activeUsers.size} active users`);

      res.status(201).json(postWithCounts);
    } catch (error) {
      console.error('Error creating post:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

        app.get('/api/posts/:postId/comments', async (req, res) => {
          try {
            const { postId } = req.params;
            const { user_id } = req.query;

            const [comments] = await db.execute(`
              SELECT c.*, u.name as user_name, u.email as user_email
              FROM comments c
              JOIN users u ON c.user_id = u.user_id
              WHERE c.post_id = ?
              ORDER BY c.created_at ASC
            `, [postId]);

            const commentsWithLikes = await Promise.all(
              comments.map(async (comment) => {
                const [likes] = await db.execute(
                  'SELECT COUNT(*) as count FROM comment_likes WHERE comment_id = ?',
                  [comment.comment_id]
                );

                const [userLike] = await db.execute(
                  'SELECT 1 as is_liked FROM comment_likes WHERE comment_id = ? AND user_id = ?',
                  [comment.comment_id, user_id]
                );

                return {
                  ...comment,
                  likes_count: likes[0]?.count || 0,
                  is_liked: userLike.length > 0
                };
              })
            );

            res.json(commentsWithLikes);
          } catch (error) {
            console.error('Error loading comments:', error);
            res.status(500).json({ error: 'Database error' });
          }
        });

        // Исправленный endpoint для добавления комментариев
  app.post('/api/posts/:postId/comments', async (req, res) => {
    try {
      const { postId } = req.params;
      const { user_id, content, parent_comment_id = null } = req.body;
      
      console.log('Adding comment:', { postId, user_id, content });
      
      if (!postId || !user_id || !content) {
        return res.status(400).json({ error: 'Отсутствуют обязательные параметры' });
      }

      // Проверяем существование поста
      const [posts] = await db.execute(
        'SELECT post_id FROM posts WHERE post_id = ?',
        [postId]
      );

      if (posts.length === 0) {
        return res.status(404).json({ error: 'Пост не найден' });
      }

      const [result] = await db.execute(
        'INSERT INTO comments (post_id, user_id, content, parent_comment_id) VALUES (?, ?, ?, ?)',
        [postId, user_id, content, parent_comment_id]
      );

      // Обновляем счетчик комментариев в посте
      await db.execute(
        'UPDATE posts SET comments_count = COALESCE(comments_count, 0) + 1 WHERE post_id = ?',
        [postId]
      );

      // Получаем полные данные комментария
      const [comments] = await db.execute(`
        SELECT c.*, u.name as user_name, u.email as user_email 
        FROM comments c 
        JOIN users u ON c.user_id = u.user_id 
        WHERE c.comment_id = ?
      `, [result.insertId]);

      const fullComment = comments[0];

      // Создаем уведомление для автора поста
      const [postAuthors] = await db.execute(
        'SELECT user_id FROM posts WHERE post_id = ?',
        [postId]
      );
      
      if (postAuthors.length > 0 && postAuthors[0].user_id !== parseInt(user_id)) {
        await db.execute(
          'INSERT INTO notifications (user_id, from_user_id, type, post_id, comment_id) VALUES (?, ?, "comment", ?, ?)',
          [postAuthors[0].user_id, user_id, postId, result.insertId]
        );
      }

      console.log('Comment added successfully:', fullComment);
      
      res.status(201).json({
        ...fullComment,
        likes_count: 0,
        is_liked: false
      });

    } catch (error) {
      console.error('Ошибка добавления комментария:', error);
      res.status(500).json({ error: 'Не удалось добавить комментарий: ' + error.message });
    }
  });

        // Исправленный endpoint для лайков комментариев
  app.post('/api/comments/:commentId/like', async (req, res) => {
    try {
      const { commentId } = req.params;
      const { user_id } = req.body;
      
      console.log('Comment like request:', { commentId, user_id });
      
      if (!commentId || !user_id) {
        return res.status(400).json({ error: 'Отсутствуют обязательные параметры' });
      }

      // Проверяем существование комментария
      const [comments] = await db.execute(
        'SELECT comment_id FROM comments WHERE comment_id = ?',
        [commentId]
      );

      if (comments.length === 0) {
        return res.status(404).json({ error: 'Комментарий не найден' });
      }

      const [existingLikes] = await db.execute(
        'SELECT * FROM comment_likes WHERE comment_id = ? AND user_id = ?',
        [commentId, user_id]
      );

      let is_liked;
      let likes_count;

      if (existingLikes.length > 0) {
        // Удаляем лайк
        await db.execute(
          'DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?',
          [commentId, user_id]
        );
        
        is_liked = false;
        console.log('Comment like removed');
      } else {
        // Добавляем лайк
        await db.execute(
          'INSERT INTO comment_likes (comment_id, user_id) VALUES (?, ?)',
          [commentId, user_id]
        );
        
        is_liked = true;
        console.log('Comment like added');
      }

      // Получаем обновленное количество лайков
      const [likes] = await db.execute(
        'SELECT COUNT(*) as count FROM comment_likes WHERE comment_id = ?',
        [commentId]
      );

      likes_count = likes[0]?.count || 0;

      res.json({ 
        comment_id: parseInt(commentId),
        user_id: parseInt(user_id),
        is_liked,
        likes_count
      });

    } catch (error) {
      console.error('Ошибка лайка комментария:', error);
      res.status(500).json({ error: 'Не удалось обработать лайк комментария: ' + error.message });
    }
  });

        // =========================== API ДЛЯ ДРУЗЕЙ ============================
      // =========================== API ДЛЯ ДРУЗЕЙ ============================

  // Получение списка друзей
  app.get('/api/users/:userId/friends', async (req, res) => {
    try {
      const { userId } = req.params;
      
      console.log('Loading friends for user:', userId);

      if (!userId || isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      const [friends] = await db.execute(`
        SELECT 
          u.user_id, 
          u.name, 
          u.email, 
          u.avatar_url, 
          u.is_online, 
          u.last_seen,
          u.bio
        FROM friendships f
        JOIN users u ON (
          (f.user_id1 = ? AND u.user_id = f.user_id2) OR 
          (f.user_id2 = ? AND u.user_id = f.user_id1)
        )
        WHERE f.status = 'accepted'
        ORDER BY u.is_online DESC, u.name ASC
      `, [parseInt(userId), parseInt(userId)]);

      console.log(`Found ${friends.length} friends for user ${userId}`);
      res.json(friends);

    } catch (error) {
      console.error('Error loading friends:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  // Получение заявок в друзья
  app.get('/api/users/:userId/friend-requests', async (req, res) => {
    try {
      const { userId } = req.params;
      
      console.log('Loading friend requests for user:', userId);

      if (!userId || isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      const [requests] = await db.execute(`
        SELECT 
          f.friendship_id,
          f.user_id1,
          f.user_id2, 
          f.action_user_id,
          f.status,
          f.created_at,
          u.name as from_user_name, 
          u.email as from_user_email,
          u.avatar_url as from_user_avatar
        FROM friendships f
        JOIN users u ON f.action_user_id = u.user_id
        WHERE (
          (f.user_id1 = ? AND f.user_id2 != ?) OR 
          (f.user_id2 = ? AND f.user_id1 != ?)
        )
        AND f.status = 'pending'
        AND f.action_user_id != ?
        ORDER BY f.created_at DESC
      `, [parseInt(userId), parseInt(userId), parseInt(userId), parseInt(userId), parseInt(userId)]);

      console.log(`Found ${requests.length} friend requests for user ${userId}`);
      res.json(requests);

    } catch (error) {
      console.error('Error loading friend requests:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  // Отправка запроса в друзья
  app.post('/api/friends/request', async (req, res) => {
    try {
      const { from_user_id, to_user_id } = req.body;
      
      console.log('Friend request data:', { from_user_id, to_user_id });

      // Валидация параметров
      if (!from_user_id || !to_user_id) {
        return res.status(400).json({ 
          error: 'from_user_id и to_user_id обязательны',
          received: { from_user_id, to_user_id }
        });
      }

      if (from_user_id === to_user_id) {
        return res.status(400).json({ error: 'Нельзя отправить запрос самому себе' });
      }

      // Проверяем существование пользователей
      const [users] = await db.execute(
        'SELECT user_id FROM users WHERE user_id IN (?, ?) AND is_active = TRUE',
        [parseInt(from_user_id), parseInt(to_user_id)]
      );

      if (users.length !== 2) {
        return res.status(404).json({ error: 'Один из пользователей не найден' });
      }

      // Проверяем, не существует ли уже дружба или запрос
      const [existingFriendships] = await db.execute(
        `SELECT friendship_id, status 
        FROM friendships 
        WHERE (user_id1 = ? AND user_id2 = ?) OR (user_id1 = ? AND user_id2 = ?)`,
        [parseInt(from_user_id), parseInt(to_user_id), parseInt(to_user_id), parseInt(from_user_id)]
      );

      if (existingFriendships.length > 0) {
        const existing = existingFriendships[0];
        if (existing.status === 'pending') {
          return res.status(400).json({ error: 'Запрос в друзья уже отправлен' });
        } else if (existing.status === 'accepted') {
          return res.status(400).json({ error: 'Пользователь уже у вас в друзьях' });
        }
      }

      // Создаем запрос в друзья
      const [result] = await db.execute(
        'INSERT INTO friendships (user_id1, user_id2, action_user_id, status) VALUES (?, ?, ?, "pending")',
        [parseInt(from_user_id), parseInt(to_user_id), parseInt(from_user_id)]
      );

      console.log('Friend request created with ID:', result.insertId);

      // Создаем уведомление
      await db.execute(
        'INSERT INTO notifications (user_id, from_user_id, type, friendship_id) VALUES (?, ?, "friend_request", ?)',
        [parseInt(to_user_id), parseInt(from_user_id), result.insertId]
      );

      res.status(201).json({ 
        message: 'Запрос в друзья отправлен',
        friendship_id: result.insertId 
      });

    } catch (error) {
      console.error('Error sending friend request:', error);
      res.status(500).json({ 
        error: 'Database error: ' + error.message,
        details: 'Не удалось отправить запрос в друзья'
      });
    }
  });

  // Ответ на запрос дружбы
  app.post('/api/friends/respond', async (req, res) => {
    try {
      const { friendship_id, response, user_id } = req.body;
      
      console.log('Friend request response:', { friendship_id, response, user_id });

      // Валидация
      if (!friendship_id || !response || !user_id) {
        return res.status(400).json({ 
          error: 'friendship_id, response и user_id обязательны',
          received: { friendship_id, response, user_id }
        });
      }

      const validResponses = ['accepted', 'declined'];
      if (!validResponses.includes(response)) {
        return res.status(400).json({ 
          error: 'response должен быть "accepted" или "declined"',
          received: response
        });
      }

      // Проверяем существование запроса
      const [friendships] = await db.execute(
        'SELECT * FROM friendships WHERE friendship_id = ?',
        [parseInt(friendship_id)]
      );

      if (friendships.length === 0) {
        return res.status(404).json({ error: 'Запрос дружбы не найден' });
      }

      const friendship = friendships[0];
      
      // Проверяем, что пользователь имеет право отвечать на этот запрос
      const isUserInFriendship = friendship.user_id1 === parseInt(user_id) || friendship.user_id2 === parseInt(user_id);
      if (!isUserInFriendship) {
        return res.status(403).json({ error: 'Нет прав для ответа на этот запрос' });
      }

      // Обновляем статус дружбы
      await db.execute(
        'UPDATE friendships SET status = ? WHERE friendship_id = ?',
        [response, parseInt(friendship_id)]
      );

      console.log(`Friend request ${friendship_id} ${response} by user ${user_id}`);

      // Если запрос принят, создаем уведомление для отправителя
      if (response === 'accepted') {
        const from_user_id = friendship.action_user_id;
        
        await db.execute(
          'INSERT INTO notifications (user_id, from_user_id, type, friendship_id) VALUES (?, ?, "friend_accept", ?)',
          [parseInt(from_user_id), parseInt(user_id), parseInt(friendship_id)]
        );
      }

      res.json({ 
        message: `Запрос дружбы ${response === 'accepted' ? 'принят' : 'отклонен'}`,
        friendship_id: parseInt(friendship_id),
        status: response
      });

    } catch (error) {
      console.error('Error responding to friend request:', error);
      res.status(500).json({ 
        error: 'Database error: ' + error.message,
        details: 'Не удалось обработать запрос дружбы'
      });
    }
  });

  // Удаление друга
  app.delete('/api/friends', async (req, res) => {
    try {
      const { user_id, friend_id } = req.body;
      
      console.log('Remove friend request:', { user_id, friend_id });

      // Валидация
      if (!user_id || !friend_id) {
        return res.status(400).json({ 
          error: 'user_id и friend_id обязательны',
          received: { user_id, friend_id }
        });
      }

      if (user_id === friend_id) {
        return res.status(400).json({ error: 'Нельзя удалить самого себя' });
      }

      // Находим запись о дружбе
      const [friendships] = await db.execute(
        `SELECT friendship_id, user_id1, user_id2, status 
        FROM friendships 
        WHERE status = 'accepted' 
        AND ((user_id1 = ? AND user_id2 = ?) OR (user_id1 = ? AND user_id2 = ?))`,
        [parseInt(user_id), parseInt(friend_id), parseInt(friend_id), parseInt(user_id)]
      );

      if (friendships.length === 0) {
        return res.status(404).json({ error: 'Запись о дружбе не найдена' });
      }

      const friendshipId = friendships[0].friendship_id;

      // Удаляем запись о дружбе
      await db.execute(
        'DELETE FROM friendships WHERE friendship_id = ?',
        [parseInt(friendshipId)]
      );

      console.log(`Friendship ${friendshipId} deleted between ${user_id} and ${friend_id}`);

      res.json({ 
        success: true,
        message: 'Друг успешно удален',
        friendship_id: friendshipId,
        user_id: parseInt(user_id),
        friend_id: parseInt(friend_id)
      });

    } catch (error) {
      console.error('Error removing friend:', error);
      res.status(500).json({ 
        success: false,
        error: 'Не удалось удалить друга: ' + error.message 
      });
    }
  });

  // Проверка статуса дружбы
  app.get('/api/friends/check/:userId/:friendId', async (req, res) => {
    try {
      const { userId, friendId } = req.params;
      
      console.log('Check friendship status:', { userId, friendId });

      if (!userId || !friendId) {
        return res.status(400).json({ error: 'userId и friendId обязательны' });
      }

      const [friendships] = await db.execute(
        `SELECT friendship_id, status, action_user_id 
        FROM friendships 
        WHERE ((user_id1 = ? AND user_id2 = ?) OR (user_id1 = ? AND user_id2 = ?))`,
        [parseInt(userId), parseInt(friendId), parseInt(friendId), parseInt(userId)]
      );

      if (friendships.length === 0) {
        return res.json({ 
          is_friend: false,
          status: 'not_friends'
        });
      }

      const friendship = friendships[0];
      
      res.json({
        is_friend: friendship.status === 'accepted',
        status: friendship.status,
        friendship_id: friendship.friendship_id,
        is_pending: friendship.status === 'pending',
        action_user_id: friendship.action_user_id,
        is_outgoing: friendship.action_user_id === parseInt(userId)
      });

    } catch (error) {
      console.error('Error checking friendship:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  // Получение предложенных друзей
  app.get('/api/users/suggested/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      
      console.log('Loading suggested friends for user:', userId);

      if (!userId || isNaN(userId)) {
        return res.status(400).json({ error: 'Invalid user ID' });
      }

      // Упрощенный запрос для предложенных друзей
      const [suggestedUsers] = await db.execute(`
        SELECT DISTINCT 
          u.user_id, 
          u.name, 
          u.email, 
          u.avatar_url, 
          u.is_online, 
          u.last_seen,
          u.bio,
          (SELECT COUNT(*) FROM friendships f 
          WHERE ((f.user_id1 = u.user_id AND f.user_id2 IN 
                  (SELECT CASE WHEN user_id1 = ? THEN user_id2 ELSE user_id1 END 
                  FROM friendships WHERE (user_id1 = ? OR user_id2 = ?) AND status = 'accepted'))
                  OR (f.user_id2 = u.user_id AND f.user_id1 IN 
                  (SELECT CASE WHEN user_id1 = ? THEN user_id2 ELSE user_id1 END 
                  FROM friendships WHERE (user_id1 = ? OR user_id2 = ?) AND status = 'accepted'))
          ) AND f.status = 'accepted') as mutual_friends
        FROM users u
        WHERE u.user_id != ?
          AND u.user_id NOT IN (
            SELECT 
              CASE 
                WHEN user_id1 = ? THEN user_id2 
                ELSE user_id1 
              END as friend_id
            FROM friendships 
            WHERE (user_id1 = ? OR user_id2 = ?) 
              AND status IN ('accepted', 'pending')
          )
          AND u.is_active = TRUE
        ORDER BY mutual_friends DESC, RAND()
        LIMIT 10
      `, [
        parseInt(userId), parseInt(userId), parseInt(userId),
        parseInt(userId), parseInt(userId), parseInt(userId),
        parseInt(userId), parseInt(userId), parseInt(userId), parseInt(userId)
      ]);

      console.log(`Found ${suggestedUsers.length} suggested friends for user ${userId}`);
      res.json(suggestedUsers);

    } catch (error) {
      console.error('Error loading suggested friends:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

        // =========================== API ДЛЯ УВЕДОМЛЕНИЙ ============================
        app.get('/api/users/:userId/notifications', async (req, res) => {
          try {
            const { userId } = req.params;
            const { unread_only = false } = req.query;
            
            let query = `
              SELECT n.*, u.name as from_user_name, u.email as from_user_email,
                    p.title as post_title, c.content as comment_content
              FROM notifications n
              JOIN users u ON n.from_user_id = u.user_id
              LEFT JOIN posts p ON n.post_id = p.post_id
              LEFT JOIN comments c ON n.comment_id = c.comment_id
              WHERE n.user_id = ?
            `;
            
            const params = [userId];
            
            if (unread_only) {
              query += ' AND n.is_read = FALSE';
            }
            
            query += ' ORDER BY n.created_at DESC LIMIT 50';
            
            const [notifications] = await db.execute(query, params);

            res.json(notifications);
          } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Database error' });
          }
        });

        app.put('/api/notifications/:notificationId/read', async (req, res) => {
          try {
            const { notificationId } = req.params;
            
            await db.execute(
              'UPDATE notifications SET is_read = TRUE WHERE notification_id = ?',
              [notificationId]
            );

            res.json({ message: 'Уведомление отмечено как прочитанное' });
          } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Database error' });
          }
        });

        app.put('/api/users/:userId/notifications/read-all', async (req, res) => {
          try {
            const { userId } = req.params;
            
            await db.execute(
              'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
              [userId]
            );

            res.json({ message: 'Все уведомления отмечены как прочитанные' });
          } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Database error' });
          }
        });

        // =========================== API ДЛЯ ПРОФИЛЕЙ ============================
        // В файле server.js, в endpoint /api/users/:userId/profile
  // Исправленный endpoint для получения профиля
  app.get('/api/users/:userId/profile', async (req, res) => {
    try {
      const { userId } = req.params;
      
      console.log('=== LOADING PROFILE API ===');
      console.log('Requested user ID:', userId);
      
      const [users] = await db.execute(`
        SELECT 
          u.user_id, 
          u.name, 
          u.surname, 
          u.nick, 
          u.email, 
          u.role, 
          u.created_at, 
          u.is_online, 
          u.last_seen, 
          u.avatar_url, 
          u.banner_url,
          u.bio,
          COUNT(DISTINCT p.post_id) as posts_count,
          COUNT(DISTINCT f.friendship_id) as friends_count
        FROM users u
        LEFT JOIN posts p ON u.user_id = p.user_id AND p.is_published = TRUE
        LEFT JOIN friendships f ON (u.user_id = f.user_id1 OR u.user_id = f.user_id2) AND f.status = 'accepted'
        WHERE u.user_id = ?
        GROUP BY u.user_id
      `, [userId]);

      console.log('Users found:', users.length);

      if (users.length === 0) {
        console.log('User not found');
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      const user = users[0];
      
      console.log('User data from DB:', {
        user_id: user.user_id,
        name: user.name,
        avatar_url: user.avatar_url,
        banner_url: user.banner_url
      });
      
      // УБИРАЕМ добавление полных URL - возвращаем относительные пути
      const userWithUrls = {
        ...user,
        // Оставляем относительные пути, фронтенд сам добавит базовый URL
        avatar_url: user.avatar_url,
        banner_url: user.banner_url
      };

      console.log('User data with relative URLs:', {
        avatar_url: userWithUrls.avatar_url,
        banner_url: userWithUrls.banner_url
      });

      res.json(userWithUrls);
    } catch (error) {
      console.error('Error loading profile:', error);
      res.status(500).json({ error: 'Database error: ' + error.message });
    }
  });

  // Endpoint для получения аватара пользователя
  app.get('/api/users/:userId/avatar', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const [users] = await db.execute(
        'SELECT avatar_url FROM users WHERE user_id = ?',
        [userId]
      );

      if (users.length === 0) {
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      const user = users[0];
      const avatarUrl = user.avatar_url;

      if (!avatarUrl) {
        return res.status(404).json({ error: 'Аватар не найден' });
      }

      // Если это полный путь, берем только часть после /uploads
      let filePath = avatarUrl;
      if (filePath.startsWith('/uploads/')) {
        filePath = filePath.substring(1); // Удаляем начальный /
      }

      // Полный путь к файлу
      const fullPath = path.join(__dirname, '..', '..', filePath);
      console.log('Attempting to send avatar:', fullPath, 'Avatar URL:', avatarUrl);

      // Проверяем существует ли файл
      if (!fs.existsSync(fullPath)) {
        console.log('Avatar file not found:', fullPath);
        return res.status(404).json({ error: 'Файл аватара не найден' });
      }

      // Отправляем файл
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(fullPath);
    } catch (error) {
      console.error('Error getting avatar:', error);
      res.status(500).json({ error: 'Server error: ' + error.message });
    }
  });

  // Endpoint для принудительного обновления статических файлов
  app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res, path) => {
      // Отключаем кэширование для разработки
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      
      // Устанавливаем правильные заголовки для изображений
      if (path.endsWith('.jpg') || path.endsWith('.jpeg')) {
        res.setHeader('Content-Type', 'image/jpeg');
      } else if (path.endsWith('.png')) {
        res.setHeader('Content-Type', 'image/png');
      } else if (path.endsWith('.gif')) {
        res.setHeader('Content-Type', 'image/gif');
      }
    }
  }));

        app.get('/api/users/:userId/posts', async (req, res) => {
          try {
            const { userId } = req.params;
            const { current_user_id } = req.query;

            let query = `
              SELECT p.*, u.name as author_name, u.email as author_email
              FROM posts p
              JOIN users u ON p.user_id = u.user_id
              WHERE p.user_id = ? AND p.is_published = TRUE
            `;
            
            let params = [userId];

            // Если current_user_id передан и это тот же пользователь, показываем все посты
            if (current_user_id && current_user_id !== 'undefined' && current_user_id !== 'null' && parseInt(current_user_id) === parseInt(userId)) {
              // Показываем все посты пользователя (и публичные и приватные)
            } else {
              // Для других пользователей показываем только публичные посты
              query += ' AND p.is_public = TRUE';
            }
            
            query += ' ORDER BY p.created_at DESC';

            console.log('Executing user posts query:', query);
            console.log('With params:', params);

            const [posts] = await db.execute(query, params);

            const postsWithCounts = await Promise.all(
              posts.map(async (post) => {
                const [likes] = await db.execute(
                  'SELECT COUNT(*) as count FROM post_likes WHERE post_id = ?',
                  [post.post_id]
                );

                const [comments] = await db.execute(
                  'SELECT COUNT(*) as count FROM comments WHERE post_id = ?',
                  [post.post_id]
                );

                const [views] = await db.execute(
                  'SELECT COUNT(*) as count FROM post_views WHERE post_id = ? AND user_id <> ?',
                  [post.post_id, post.user_id]
                );

                const [userLike] = await db.execute(
                  'SELECT 1 as is_liked FROM post_likes WHERE post_id = ? AND user_id = ?',
                  [post.post_id, current_user_id]
                );

                return {
                  ...post,
                  likes_count: likes[0]?.count || 0,
                  comments_count: comments[0]?.count || 0,
                  views_count: views[0]?.count || 0,
                  is_liked: userLike.length > 0
                };
              })
            );

            res.json(postsWithCounts);
          } catch (error) {
            console.error('Error loading user posts:', error);
            res.status(500).json({ error: 'Database error' });
          }
        });

  app.put('/api/users/:userId/profile', (req, res, next) => {
    console.log('=== MULTER UPLOAD START ===');
    console.log('Content-Type:', req.headers['content-type']);
    console.log('Content-Length:', req.headers['content-length']);
    
    uploadProfile(req, res, function (err) {
      if (err) {
        console.error('Multer error:', err);
        console.error('Multer error code:', err.code);
        console.error('Multer error field:', err.field);
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({ error: `Unexpected field: ${err.field}. Only 'avatar' and 'banner' are allowed.` });
        }
        return res.status(400).json({ error: err.message });
      }
      console.log('Multer processing completed');
      console.log('Files processed:', req.files);
      console.log('Body fields:', req.body);
      next();
    });
  }, async (req, res) => {
    let connection;
    try {
      const { userId } = req.params;
      const { name, bio } = req.body;
      const files = req.files;
      
      console.log('=== PROFILE UPDATE START ===');
      console.log('User ID:', userId);
      console.log('Name:', name);
      console.log('Bio:', bio);
      console.log('Files object:', files);
      
      if (files) {
        if (files.avatar) {
          console.log('Avatar file details:', {
            filename: files.avatar[0].filename,
            originalname: files.avatar[0].originalname,
            size: files.avatar[0].size,
            mimetype: files.avatar[0].mimetype,
            path: files.avatar[0].path
          });
        }
        if (files.banner) {
          console.log('Banner file details:', {
            filename: files.banner[0].filename,
            originalname: files.banner[0].originalname,
            size: files.banner[0].size,
            mimetype: files.banner[0].mimetype,
            path: files.banner[0].path
          });
        }
      }

      // Проверяем существование пользователя
      const [existingUsers] = await db.execute('SELECT user_id FROM users WHERE user_id = ?', [userId]);
      if (existingUsers.length === 0) {
        return res.status(404).json({ error: 'Пользователь не найден' });
      }

      // Начинаем транзакцию
      connection = await db.getConnection();
      await connection.beginTransaction();

      try {
        let updateFields = ['updated_at = NOW()'];
        let params = [];

        if (name !== undefined) {
          updateFields.push('name = ?');
          params.push(name);
        }
        
        if (bio !== undefined) {
          updateFields.push('bio = ?');
          params.push(bio);
        }
        
        // Обработка аватара
        if (files?.avatar) {
          const avatarUrl = `/uploads/avatars/${files.avatar[0].filename}`;
          updateFields.push('avatar_url = ?');
          params.push(avatarUrl);
          console.log('Setting avatar_url to:', avatarUrl);
        }
        
        // Обработка баннера
        if (files?.banner) {
          const bannerUrl = `/uploads/banners/${files.banner[0].filename}`;
          updateFields.push('banner_url = ?');
          params.push(bannerUrl);
          console.log('Setting banner_url to:', bannerUrl);
        }
        
        if (updateFields.length === 0) {
          await connection.rollback();
          return res.status(400).json({ error: 'Нет данных для обновления' });
        }
        
        params.push(userId);
        
        const query = `UPDATE users SET ${updateFields.join(', ')} WHERE user_id = ?`;
        console.log('Executing SQL:', query);
        console.log('With parameters:', params);
        
        const [result] = await connection.execute(query, params);
        console.log('Database update result:', result);
        console.log('Affected rows:', result.affectedRows);

        // Получаем обновленные данные пользователя
        const [users] = await connection.execute(`
          SELECT 
            user_id, 
            name, 
            email, 
            role, 
            created_at, 
            is_online, 
            last_seen, 
            avatar_url, 
            banner_url, 
            bio
          FROM users 
          WHERE user_id = ?
        `, [userId]);

        if (users.length === 0) {
          await connection.rollback();
          return res.status(404).json({ error: 'Пользователь не найден после обновления' });
        }

        const updatedUser = users[0];
        console.log('Final user data from database:', {
          user_id: updatedUser.user_id,
          name: updatedUser.name,
          avatar_url: updatedUser.avatar_url,
          banner_url: updatedUser.banner_url,
          bio: updatedUser.bio
        });
        
        // Фиксируем транзакцию
        await connection.commit();
        console.log('Transaction committed successfully');
        
        // Проверяем существование файлов на диске
        if (files?.avatar) {
          const avatarPath = path.join(__dirname, 'uploads/avatars', files.avatar[0].filename);
          const avatarExists = fs.existsSync(avatarPath);
          console.log('Avatar file exists on disk:', avatarExists, 'at path:', avatarPath);
        }
        
        if (files?.banner) {
          const bannerPath = path.join(__dirname, 'uploads/banners', files.banner[0].filename);
          const bannerExists = fs.existsSync(bannerPath);
          console.log('Banner file exists on disk:', bannerExists, 'at path:', bannerPath);
        }

        res.json(updatedUser);

      } catch (transactionError) {
        console.error('Transaction error:', transactionError);
        await connection.rollback();
        throw transactionError;
      }

    } catch (error) {
      console.error('Profile update error:', error);
      if (connection) await connection.rollback();
      res.status(500).json({ error: 'Database error: ' + error.message });
    } finally {
      if (connection) {
        connection.release();
        console.log('Database connection released');
      }
      console.log('=== PROFILE UPDATE END ===');
    }
  });

  // Добавьте этот endpoint для диагностики
  app.get('/api/debug/files', async (req, res) => {
    try {
      const avatarsDir = path.join(__dirname, 'uploads/avatars');
      const bannersDir = path.join(__dirname, 'uploads/banners');
      
      const avatarFiles = fs.existsSync(avatarsDir) ? fs.readdirSync(avatarsDir) : [];
      const bannerFiles = fs.existsSync(bannersDir) ? fs.readdirSync(bannersDir) : [];
      
      res.json({
        avatars: {
          directory: avatarsDir,
          exists: fs.existsSync(avatarsDir),
          files: avatarFiles
        },
        banners: {
          directory: bannersDir,
          exists: fs.existsSync(bannersDir),
          files: bannerFiles
        }
      });
    } catch (error) {
      console.error('Debug files error:', error);
      res.status(500).json({ error: error.message });
    }
  });

      // =========================== API ДЛЯ АВАТАРОВ ============================
  // Исправленный endpoint для получения аватара
  app.get('/api/users/:userId/avatar', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const [users] = await db.execute(
        'SELECT avatar_url FROM users WHERE user_id = ?',
        [userId]
      );

      if (users.length === 0 || !users[0].avatar_url) {
        return res.status(404).json({ error: 'Аватар не найден' });
      }

      const avatarPath = path.join(__dirname, users[0].avatar_url);
      
      if (!fs.existsSync(avatarPath)) {
        return res.status(404).json({ error: 'Файл аватара не найден' });
      }

      // Отправляем файл как статический
      res.sendFile(avatarPath);
    } catch (error) {
      console.error('Error getting avatar:', error);
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Вспомогательная функция для определения MIME типа
  function getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml'
    };
    return mimeTypes[ext] || 'application/octet-stream';
  }

  // Обновленный endpoint поиска пользователей с аватарами
  app.get('/users/search/:query', async (req, res) => {
    try {
      const query = `%${req.params.query}%`;
      
      const [users] = await db.execute(
        'SELECT user_id, name, email, avatar_url, is_online, last_seen FROM users WHERE name LIKE ? OR email LIKE ?',
        [query, query]
      );

      res.json(users);
    } catch(error) {
      console.error(error);
      res.status(500).json({error: 'Database error'});
    }
  });

  // Обновленный endpoint чатов с информацией об аватарах
  app.get('/chats/:userId', async (req, res) => {
    try {
      const userId = req.params.userId;
      
      const [chats] = await db.execute(`
        SELECT c.*, 
              GROUP_CONCAT(u.user_id) as participant_ids,
              GROUP_CONCAT(u.name) as participant_names,
              GROUP_CONCAT(u.avatar_url) as participant_avatars,
              (SELECT content FROM messages WHERE chat_id = c.chat_id ORDER BY created_at DESC LIMIT 1) as last_message,
              (SELECT created_at FROM messages WHERE chat_id = c.chat_id ORDER BY created_at DESC LIMIT 1) as last_message_time,
              (SELECT user_id FROM messages WHERE chat_id = c.chat_id ORDER BY created_at DESC LIMIT 1) as last_message_sender_id,
              (SELECT COUNT(*) FROM messages WHERE chat_id = c.chat_id AND is_read = FALSE AND user_id != ?) as unread_count
        FROM chats c
        JOIN chat_participants cp ON c.chat_id = cp.chat_id
        JOIN users u ON cp.user_id = u.user_id
        WHERE c.chat_id IN (SELECT chat_id FROM chat_participants WHERE user_id = ?)
        GROUP BY c.chat_id
        ORDER BY COALESCE(last_message_time, '1970-01-01') DESC, c.created_at DESC
      `, [userId, userId]);

      res.json(chats);
    } catch(error) {
      console.error(error);
      res.status(500).json({error: 'Database error'});
    }
  });
        app.get('/api/users/search/:query', async (req, res) => {
          try {
            const query = `%${req.params.query}%`;
            
            const [users] = await db.execute(
              'SELECT user_id, name, email, avatar_url, is_online, last_seen FROM users WHERE name LIKE ? OR email LIKE ? OR nick LIKE ? LIMIT 20',
              [query, query, query]
            );

            res.json(users);
          } catch(error) {
            console.error(error);
            res.status(500).json({error: 'Database error'});
          }
        });

        // =========================== СЛУЖЕБНЫЕ МАРШРУТЫ ============================
        app.get('/status', (req, res) => {
          res.json({
            status: 'OK',
            timestamp: new Date().toISOString(),
            activeUsers: activeUsers.size,
            environment: process.env.NODE_ENV || 'development'
          });
        });

        app.get('/', (req, res) => {
          res.json({
            message: 'Социальная сеть API',
            version: '1.0.0',
            endpoints: {
              auth: ['POST /auth/login', 'GET /auth/me'],
              users: ['GET /users', 'POST /users', 'GET /users/search/:query'],
              chats: ['GET /chats/:userId', 'GET /chats/check/:userId/:participantId'],
              messages: ['GET /messages/:chatId', 'PUT /messages/:messageId', 'DELETE /messages/:messageId'],
              posts: ['GET /api/posts', 'POST /api/posts'],
              friends: ['GET /api/users/:userId/friends', 'POST /api/friends/request'],
              notifications: ['GET /api/users/:userId/notifications']
            }
          });
        });

        app.use((error, req, res, next) => {
          console.error('Global error handler:', error);
          
          if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
              return res.status(400).json({ error: 'Файл слишком большой' });
            }
          }
          
          res.status(500).json({ error: 'Внутренняя ошибка сервера' });
        });

        server.listen(PORT, '0.0.0.0', () => {
          console.log(`🚀 Сервер запущен на http://0.0.0.0:${PORT}`);
          console.log(`📱 WebSocket сервер активен на порту ${PORT}`);
          console.log(`🌐 Доступен по адресу http://151.247.196.66:${PORT}`);
          console.log(`🕒 Время запуска: ${new Date().toLocaleString()}`);
        });

        module.exports = { app, io, activeUsers };
