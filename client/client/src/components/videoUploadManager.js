const API_BASE_URL = 'http://151.247.196.66:5001';

const listeners = new Set();
let uploadState = {
  active: false,
  progress: 0,
  status: 'idle',
  message: '',
  uploadId: null,
  uploadedPostId: null,
  error: null
};
let currentXhr = null;

const emit = () => {
  listeners.forEach((listener) => {
    try {
      listener(uploadState);
    } catch (error) {
      console.error('Upload listener error:', error);
    }
  });
};

const setState = (partial) => {
  uploadState = { ...uploadState, ...partial };
  emit();
};

const parseServerError = (xhr) => {
  let message = 'Не удалось загрузить видео';
  try {
    const contentType = xhr.getResponseHeader('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = JSON.parse(xhr.responseText || '{}');
      if (payload?.error) {
        message = payload.error;
      }
    } else if (xhr.responseText) {
      message = xhr.responseText.slice(0, 220);
    }
  } catch {
    if (xhr.responseText) {
      message = xhr.responseText.slice(0, 220);
    }
  }
  return message;
};

export const getVideoUploadState = () => uploadState;

export const subscribeVideoUpload = (listener) => {
  listeners.add(listener);
  listener(uploadState);
  return () => listeners.delete(listener);
};

export const startVideoUpload = (draft) => {
  if (!draft?.file) {
    throw new Error('Файл для загрузки не найден');
  }

  if (currentXhr) {
    try {
      currentXhr.abort();
    } catch {
      // no-op
    }
    currentXhr = null;
  }

  const uploadId = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;

  const formData = new FormData();
  formData.append('user_id', String(draft.user_id));
  formData.append('title', draft.title || draft.content?.slice(0, 100) || 'Видео');
  formData.append('content', draft.content || '');
  formData.append('category_id', String(draft.category_id || '1'));
  formData.append('is_public', draft.is_public === 'false' ? 'false' : 'true');
  if (draft.previewFile) {
    formData.append('media', draft.previewFile);
  }
  formData.append('media', draft.file);

  const xhr = new XMLHttpRequest();
  currentXhr = xhr;

  setState({
    active: true,
    progress: 0,
    status: 'uploading',
    message: 'Загрузка видео: 0%',
    uploadId,
    uploadedPostId: null,
    error: null
  });

  xhr.open('POST', `${API_BASE_URL}/api/posts`, true);

  xhr.upload.onprogress = (event) => {
    if (!event.lengthComputable) return;
    const progress = Math.round((event.loaded / event.total) * 100);
    setState({
      progress,
      status: 'uploading',
      message: `Загрузка видео: ${progress}%`
    });
  };

  xhr.onload = () => {
    if (xhr.status >= 200 && xhr.status < 300) {
      let uploadedPostId = null;
      try {
        const payload = JSON.parse(xhr.responseText || '{}');
        uploadedPostId = payload?.post_id || null;
      } catch {
        // no-op
      }

      setState({
        active: true,
        progress: 100,
        status: 'success',
        message: 'Видео загружено. Обновляем список...',
        uploadedPostId,
        error: null
      });
    } else {
      setState({
        active: true,
        progress: 0,
        status: 'error',
        message: parseServerError(xhr),
        error: true
      });
    }
    currentXhr = null;
  };

  xhr.onerror = () => {
    setState({
      active: true,
      progress: 0,
      status: 'error',
      message: 'Ошибка сети при загрузке видео',
      error: true
    });
    currentXhr = null;
  };

  xhr.send(formData);

  return uploadId;
};

export const clearVideoUploadState = () => {
  setState({
    active: false,
    progress: 0,
    status: 'idle',
    message: '',
    uploadId: null,
    uploadedPostId: null,
    error: null
  });
};
