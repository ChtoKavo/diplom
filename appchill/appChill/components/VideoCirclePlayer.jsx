import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

// Размеры видеокружка в разных контекстах
const SIZES = {
  message: Math.min(width * 0.55, 200),    // В сообщении
  fullscreen: Math.min(width * 0.85, 320), // Полноэкранный просмотр
};

const VideoCirclePlayer = ({
  uri,
  duration = 0,
  size = 'message', // 'message' | 'fullscreen'
  isCurrentUser = false,
  style,
  theme,
  onLongPress,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(0);
  const [videoDuration, setVideoDuration] = useState(duration);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  
  const videoRef = useRef(null);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const circleSize = SIZES[size] || SIZES.message;

  // Пульсация при загрузке
  useEffect(() => {
    if (isLoading) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.95,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isLoading]);

  // Обновление прогресса воспроизведения
  const onPlaybackStatusUpdate = (status) => {
    if (status.isLoaded) {
      setIsLoading(false);
      setIsPlaying(status.isPlaying);
      setCurrentPosition(status.positionMillis || 0);
      
      if (status.durationMillis) {
        setVideoDuration(status.durationMillis / 1000);
        const progress = status.positionMillis / status.durationMillis;
        progressAnim.setValue(progress);
      }
      
      // Автоповтор
      if (status.didJustFinish) {
        videoRef.current?.replayAsync();
      }
    }
    
    if (status.error) {
      console.error('Ошибка видео:', status.error);
      setHasError(true);
      setIsLoading(false);
    }
  };

  const togglePlayPause = async () => {
    if (!videoRef.current) return;
    
    try {
      const status = await videoRef.current.getStatusAsync();
      if (status.isPlaying) {
        await videoRef.current.pauseAsync();
      } else {
        await videoRef.current.playAsync();
      }
    } catch (error) {
      console.error('Ошибка toggle play/pause:', error);
    }
  };

  const toggleMute = async () => {
    if (!videoRef.current) return;
    
    try {
      await videoRef.current.setIsMutedAsync(!isMuted);
      setIsMuted(!isMuted);
    } catch (error) {
      console.error('Ошибка toggle mute:', error);
    }
  };

  const openFullscreen = () => {
    setIsFullscreen(true);
  };

  const closeFullscreen = () => {
    setIsFullscreen(false);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Рендер индикатора прогресса (круговой)
  const renderProgressRing = () => {
    const strokeWidth = 3;
    const radius = (circleSize / 2) + 4;
    const circumference = 2 * Math.PI * radius;
    
    const progressInterpolate = progressAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [circumference, 0],
    });

    return (
      <View style={[styles.progressRingContainer, { width: circleSize + 12, height: circleSize + 12 }]}>
        <Animated.View
          style={[
            styles.progressRing,
            {
              width: circleSize + 12,
              height: circleSize + 12,
              borderRadius: (circleSize + 12) / 2,
              borderWidth: strokeWidth,
              borderColor: isPlaying 
                ? (isCurrentUser ? 'rgba(255,255,255,0.5)' : (theme?.primary || '#667eea'))
                : 'rgba(255,255,255,0.2)',
            },
          ]}
        />
      </View>
    );
  };

  if (hasError) {
    return (
      <View style={[
        styles.container,
        { width: circleSize, height: circleSize },
        style,
      ]}>
        <View style={[styles.errorContainer, { borderRadius: circleSize / 2 }]}>
          <Ionicons name="alert-circle" size={32} color="#EF4444" />
          <Text style={styles.errorText}>Ошибка загрузки</Text>
        </View>
      </View>
    );
  }

  return (
    <>
      <TouchableOpacity
        onPress={togglePlayPause}
        onLongPress={onLongPress}
        activeOpacity={0.9}
        style={[styles.container, style]}
      >
        <Animated.View
          style={[
            styles.videoWrapper,
            {
              width: circleSize,
              height: circleSize,
              borderRadius: circleSize / 2,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          {/* Прогресс-кольцо */}
          {renderProgressRing()}
          
          {/* Видео */}
          <Video
            ref={videoRef}
            source={{ uri }}
            style={[
              styles.video,
              {
                width: circleSize,
                height: circleSize,
                borderRadius: circleSize / 2,
              },
            ]}
            resizeMode={ResizeMode.COVER}
            shouldPlay={false}
            isLooping={true}
            isMuted={isMuted}
            onPlaybackStatusUpdate={onPlaybackStatusUpdate}
            onLoadStart={() => setIsLoading(true)}
            onLoad={() => setIsLoading(false)}
            onError={(error) => {
              console.error('Video error:', error);
              setHasError(true);
            }}
          />
          
          {/* Индикатор загрузки */}
          {isLoading && (
            <View style={[styles.loadingOverlay, { borderRadius: circleSize / 2 }]}>
              <ActivityIndicator size="large" color="#fff" />
            </View>
          )}
          
          {/* Кнопка play/pause */}
          {!isLoading && !isPlaying && (
            <View style={styles.playOverlay}>
              <View style={styles.playButton}>
                <Ionicons name="play" size={28} color="#fff" style={{ marginLeft: 3 }} />
              </View>
            </View>
          )}
          
          {/* Кнопка звука */}
          {isPlaying && (
            <TouchableOpacity
              style={styles.muteButton}
              onPress={toggleMute}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons 
                name={isMuted ? "volume-mute" : "volume-high"} 
                size={16} 
                color="#fff" 
              />
            </TouchableOpacity>
          )}
          
          {/* Кнопка fullscreen */}
          <TouchableOpacity
            style={styles.fullscreenButton}
            onPress={openFullscreen}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="expand" size={16} color="#fff" />
          </TouchableOpacity>
          
          {/* Бейдж видеокружка */}
          <View style={styles.videoCircleBadge}>
            <Ionicons name="radio-button-on" size={12} color="#fff" />
          </View>
        </Animated.View>
        
        {/* Длительность */}
        <View style={[
          styles.durationBadge,
          isCurrentUser ? styles.durationBadgeSent : styles.durationBadgeReceived,
        ]}>
          <Text style={styles.durationText}>
            {isPlaying 
              ? formatTime(currentPosition / 1000)
              : formatTime(videoDuration)
            }
          </Text>
        </View>
      </TouchableOpacity>

      {/* Полноэкранный просмотр */}
      <Modal
        visible={isFullscreen}
        transparent
        animationType="fade"
        onRequestClose={closeFullscreen}
      >
        <View style={styles.fullscreenContainer}>
          <TouchableOpacity
            style={styles.fullscreenCloseButton}
            onPress={closeFullscreen}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          
          <View style={[
            styles.fullscreenVideoWrapper,
            {
              width: SIZES.fullscreen,
              height: SIZES.fullscreen,
              borderRadius: SIZES.fullscreen / 2,
            },
          ]}>
            <Video
              source={{ uri }}
              style={[
                styles.video,
                {
                  width: SIZES.fullscreen,
                  height: SIZES.fullscreen,
                  borderRadius: SIZES.fullscreen / 2,
                },
              ]}
              resizeMode={ResizeMode.COVER}
              shouldPlay={true}
              isLooping={true}
              isMuted={isMuted}
              useNativeControls={false}
            />
            
            {/* Кнопки управления в fullscreen */}
            <View style={styles.fullscreenControls}>
              <TouchableOpacity
                style={styles.fullscreenControlButton}
                onPress={toggleMute}
              >
                <Ionicons 
                  name={isMuted ? "volume-mute" : "volume-high"} 
                  size={24} 
                  color="#fff" 
                />
              </TouchableOpacity>
            </View>
          </View>
          
          <Text style={styles.fullscreenHint}>Нажмите × чтобы закрыть</Text>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: 4,
  },
  videoWrapper: {
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressRingContainer: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  progressRing: {
    position: 'absolute',
  },
  video: {
    backgroundColor: '#000',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  playButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  muteButton: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenButton: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoCircleBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(102, 126, 234, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  durationBadge: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  durationBadgeSent: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  durationBadgeReceived: {
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  durationText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#EF4444',
    borderStyle: 'dashed',
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    color: '#EF4444',
    fontWeight: '500',
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  fullscreenVideoWrapper: {
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  fullscreenControls: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  fullscreenControlButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenHint: {
    position: 'absolute',
    bottom: 50,
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
  },
});

export default VideoCirclePlayer;
