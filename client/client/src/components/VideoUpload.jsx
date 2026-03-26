import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiUploadCloud, FiVideo, FiArrowLeft } from 'react-icons/fi';
import { startVideoUpload } from './videoUploadManager';
import './VideoUpload.css';

const MAX_VIDEO_SIZE_MB = 200;
const MAX_PREVIEW_SIZE_MB = 10;

const formatSize = (bytes) => {
  if (!bytes) return '0 MB';
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

export function VideoUpload({ currentUser }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [privacy, setPrivacy] = useState('public');
  const [videoFile, setVideoFile] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = useMemo(() => {
    return Boolean(currentUser?.user_id && description.trim() && videoFile && !submitting);
  }, [currentUser?.user_id, description, videoFile, submitting]);

  const handleVideoChange = (event) => {
    const file = event.target.files?.[0];
    setError('');

    if (!file) {
      setVideoFile(null);
      return;
    }

    if (!file.type.startsWith('video/')) {
      setError('Выберите видеофайл.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_VIDEO_SIZE_MB * 1024 * 1024) {
      setError(`Файл слишком большой. Максимум ${MAX_VIDEO_SIZE_MB} MB.`);
      event.target.value = '';
      return;
    }

    setVideoFile(file);
  };

  const handlePreviewChange = (event) => {
    const file = event.target.files?.[0];
    setError('');

    if (!file) {
      setPreviewFile(null);
      return;
    }

    if (!file.type.startsWith('image/')) {
      setError('Для превью выберите изображение.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_PREVIEW_SIZE_MB * 1024 * 1024) {
      setError(`Превью слишком большое. Максимум ${MAX_PREVIEW_SIZE_MB} MB.`);
      event.target.value = '';
      return;
    }

    setPreviewFile(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!canSubmit) {
      setError('Заполните описание и выберите видео.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const uploadId = startVideoUpload({
        user_id: currentUser.user_id,
        title: title.trim() || description.trim().slice(0, 100),
        content: description.trim(),
        category_id: '1',
        is_public: privacy === 'public' ? 'true' : 'false',
        file: videoFile,
        previewFile
      });

      navigate('/videos', { state: { uploadId } });
    } catch (startError) {
      console.error('Ошибка запуска загрузки:', startError);
      setError(startError?.message || 'Не удалось запустить загрузку');
      setSubmitting(false);
    }
  };

  return (
    <div className="video-upload-page">
      <div className="video-upload-card">
        <button className="video-upload-back" onClick={() => navigate('/videos')}>
          <FiArrowLeft />
          Назад к видео
        </button>

        <h1 className="video-upload-title">Загрузка видео</h1>
        <p className="video-upload-subtitle">Добавьте видео в ленту как новый пост</p>

        <form className="video-upload-form" onSubmit={handleSubmit}>
          <label className="video-upload-label">
            Заголовок (необязательно)
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Мой новый ролик"
              className="video-upload-input"
              maxLength={120}
            />
          </label>

          <label className="video-upload-label">
            Описание
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Кратко расскажите о видео"
              className="video-upload-textarea"
              rows={5}
              required
            />
          </label>

          <label className="video-upload-label">
            Доступ
            <select
              value={privacy}
              onChange={(e) => setPrivacy(e.target.value)}
              className="video-upload-select"
            >
              <option value="public">Публично</option>
              <option value="private">Только я</option>
            </select>
          </label>

          <label className="video-upload-file">
            <input type="file" accept="video/*" onChange={handleVideoChange} />
            <span className="video-upload-file-inner">
              <FiUploadCloud />
              {videoFile ? 'Заменить видео' : 'Выбрать видео'}
            </span>
          </label>

          <label className="video-upload-file">
            <input type="file" accept="image/*" onChange={handlePreviewChange} />
            <span className="video-upload-file-inner">
              <FiUploadCloud />
              {previewFile ? 'Заменить превью' : 'Выбрать превью (опционально)'}
            </span>
          </label>

          {videoFile && (
            <div className="video-upload-file-info">
              <FiVideo />
              <span>{videoFile.name}</span>
              <span className="video-upload-file-size">{formatSize(videoFile.size)}</span>
            </div>
          )}

          {previewFile && (
            <div className="video-upload-file-info">
              <FiVideo />
              <span>Превью: {previewFile.name}</span>
              <span className="video-upload-file-size">{formatSize(previewFile.size)}</span>
            </div>
          )}

          {error && <div className="video-upload-error">{error}</div>}
          <button type="submit" className="video-upload-submit" disabled={!canSubmit}>
            {submitting ? 'Переход к загрузке...' : 'Опубликовать видео'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default VideoUpload;
