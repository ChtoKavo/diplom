import React, { useState } from 'react';
import './Register.css';

const Register = ({ onRegister, onSwitchToLogin, onSuccess }) => {
  const [formData, setFormData] = useState({
    name: '',
    surname: '',
    email: '',
    nick: '',
    password: '',
    confirmPassword: '',
    categories: []
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [step, setStep] = useState('personal');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const API_BASE_URL = 'http://151.247.196.66:5001';

  const renderBackground = () => (
    <div className="register-background" aria-hidden="true">
      <div className="sphere-1"></div>
      <div className="sphere-2"></div>
      <div className="sphere-3"></div>
    </div>
  );

  // Категории для выбора
  const availableCategories = [
    { id: 1, name: 'Искусство', icon: '🎨' },
    { id: 2, name: 'Музыка', icon: '🎵' },
    { id: 3, name: 'Спорт', icon: '⚽' },
    { id: 4, name: 'Технологии', icon: '💻' },
    { id: 5, name: 'Наука', icon: '🔬' },
    { id: 6, name: 'Путешествия', icon: '✈️' },
    { id: 7, name: 'Еда', icon: '🍕' },
    { id: 8, name: 'Кино', icon: '🎬' },
    { id: 9, name: 'Книги', icon: '📚' },
    { id: 10, name: 'Игры', icon: '🎮' }
  ];

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleCategoryToggle = (categoryId) => {
    setFormData(prev => {
      const categories = prev.categories.includes(categoryId)
        ? prev.categories.filter(id => id !== categoryId)
        : [...prev.categories, categoryId];
      return { ...prev, categories };
    });
  };

  const validatePersonalInfo = () => {
    if (!formData.name.trim()) {
      setError('Имя обязательно для заполнения');
      return false;
    }
    if (!formData.surname.trim()) {
      setError('Фамилия обязательна для заполнения');
      return false;
    }
    if (!formData.email.trim()) {
      setError('Email обязателен для заполнения');
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setError('Некорректный формат email');
      return false;
    }
    if (!acceptedTerms) {
      setError('Необходимо подтвердить согласие на обработку персональных данных');
      return false;
    }
    return true;
  };

  const validateCredentials = () => {
    if (formData.password.length < 6) {
      setError('Пароль должен содержать минимум 6 символов');
      return false;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Пароли не совпадают');
      return false;
    }
    return true;
  };

  const validateCategories = () => {
    if (formData.categories.length === 0) {
      setError('Выберите хотя бы одну категорию интересов');
      return false;
    }
    return true;
  };

  const nextStep = () => {
    setError('');
    
    switch (step) {
      case 'personal':
        if (validatePersonalInfo()) {
          setStep('credentials');
        }
        break;
      case 'credentials':
        if (validateCredentials()) {
          setStep('categories');
        }
        break;
      case 'categories':
        if (validateCategories()) {
          setStep('confirm');
        }
        break;
      default:
        break;
    }
  };

  const prevStep = () => {
    setError('');
    switch (step) {
      case 'credentials':
        setStep('personal');
        break;
      case 'categories':
        setStep('credentials');
        break;
      case 'confirm':
        setStep('categories');
        break;
      default:
        break;
    }
  };

  const handleRegister = async (e) => {
    if (e) e.preventDefault();
    setError('');

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          surname: formData.surname,
          nick: formData.nick || null,
          email: formData.email,
          password: formData.password,
          categories: formData.categories
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        let userData;
        
        if (data.user && data.user.user_id && data.user.name && data.user.email) {
          userData = data.user;
        } else if (data.user_id && data.name && data.email) {
          userData = data;
        } else {
          throw new Error('Некорректные данные пользователя в ответе сервера');
        }
        
        setError('✅ Регистрация успешна! Переход на страницу входа...');
        setIsSuccess(true);
        
        if (onRegister) {
          onRegister(userData);
        }
        
        setTimeout(() => {
          setIsSuccess(false);
          onSwitchToLogin();
        }, 1500);
      } else {
        const errorMsg = data.error || 'Ошибка регистрации';
        setError(errorMsg);
        
        if (errorMsg.toLowerCase().includes('email') && errorMsg.toLowerCase().includes('существует')) {
          setTimeout(() => {
            onSwitchToLogin();
          }, 2000);
        }
      }
    } catch (error) {
      console.error('Ошибка регистрации:', error);
      setError(error.message || 'Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  };

  const renderPersonalInfoForm = () => (
    <div className="register-container">
      {renderBackground()}
      <div className="header-sphere">
        <div className="header-content">
          <button 
            className="back-button"
            onClick={onSwitchToLogin}
            type="button"
          >
            ← Назад
          </button>
          <h1 className="register-title">Регистрация</h1>
          <div className="step-indicator">1/4</div>
        </div>
      </div>
      
      <div className="register-form">
        <form className="form-registration">
          <div className="form-group">
            <input
              className='inputlol'
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="Имя*"
            />
          </div>

          <div className="form-group">
            <input
              className='inputlol'
              type="text"
              id="surname"
              name="surname"
              value={formData.surname}
              onChange={handleChange}
              required
              placeholder="Фамилия*"
            />
          </div>

          <div className="form-group">
            <input
              className='inputlol'
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="Email*"
            />
          </div>

          {/* Чекбокс с подтверждением персональных данных */}
          <div className="terms-group personal-terms">
            <label className="terms-label">
              <input
                type="checkbox"
                className="terms-checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
              />
              <span className="checkmark"></span>
              <span className="terms-text">
                Я даю согласие на обработку <span className="terms-link">персональных данных</span>
              </span>
            </label>
          </div>

          {error && <div className={`error-message ${isSuccess ? 'success' : ''}`}>{error}</div>}

          <button 
            type="button" 
            className="register-button"
            onClick={nextStep}
          >
            Продолжить
          </button>
        </form>

        <div className="switch-auth">
          <p>Уже есть аккаунт? 
            <span 
              className="switch-link" 
              onClick={onSwitchToLogin}
            >
              Войти
            </span>
          </p>
        </div>
      </div>
    </div>
  );

  const renderCredentialsForm = () => (
    <div className="register-container">
      {renderBackground()}
      <div className="header-sphere">
        <div className="header-content">
          <button 
            className="back-button"
            onClick={prevStep}
            type="button"
          >
            ← Назад
          </button>
          <h1 className="register-title">Безопасность</h1>
          <div className="step-indicator">2/4</div>
        </div>
      </div>
      
      <div className="register-form">
        <form className="form-registration">
          <div className="form-group">
            <input
              className='inputlol'
              type="text"
              id="nick"
              name="nick"
              value={formData.nick}
              onChange={handleChange}
              placeholder="Никнейм (необязательно)"
            />
          </div>

          <div className="form-group">
            <input
              className='inputlol'
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              placeholder="Пароль (мин. 6 символов)*"
            />
          </div>

          <div className="form-group">
            <input
              className='inputlol'
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              placeholder="Повторите пароль*"
            />
          </div>

          {error && <div className={`error-message ${isSuccess ? 'success' : ''}`}>{error}</div>}

          <button 
            type="button" 
            className="register-button"
            onClick={nextStep}
          >
            Продолжить
          </button>
        </form>

        <div className="switch-auth">
          <p>Уже есть аккаунт? 
            <span 
              className="switch-link" 
              onClick={onSwitchToLogin}
            >
              Войти
            </span>
          </p>
        </div>
      </div>
    </div>
  );

  const renderCategoriesForm = () => (
    <div className="register-container">
      {renderBackground()}
      <div className="header-sphere">
        <div className="header-content">
          <button 
            className="back-button"
            onClick={prevStep}
            type="button"
          >
            ← Назад
          </button>
          <h1 className="register-title">Интересы</h1>
          <div className="step-indicator">3/4</div>
        </div>
      </div>
      
      <div className="register-form categories-step-form">
        <div className="categories-header">
          <div className="categories-description">
            Выберите категории, которые вас интересуют:
          </div>
          <div className="selected-count">
            Выбрано: {formData.categories.length}
          </div>
        </div>
        
        <div className="categories-grid">
          {availableCategories.map(category => (
            <div
              key={category.id}
              className={`category-card ${formData.categories.includes(category.id) ? 'selected' : ''}`}
              onClick={() => handleCategoryToggle(category.id)}
            >
              <span className="category-icon">{category.icon}</span>
              <span className="category-name">{category.name}</span>
              {formData.categories.includes(category.id) && (
                <span className="category-check">✓</span>
              )}
            </div>
          ))}
        </div>

        {error && <div className={`error-message ${isSuccess ? 'success' : ''}`}>{error}</div>}

        <button 
          type="button" 
          className="register-button"
          onClick={nextStep}
        >
          Продолжить
        </button>

        <div className="switch-auth">
          <p>Уже есть аккаунт? 
            <span 
              className="switch-link" 
              onClick={onSwitchToLogin}
            >
              Войти
            </span>
          </p>
        </div>
      </div>
    </div>
  );

  const renderConfirmForm = () => {
    // Находим названия выбранных категорий
    const selectedCategoryNames = formData.categories
      .map(id => availableCategories.find(cat => cat.id === id)?.name)
      .filter(Boolean);

    return (
      <div className="register-container">
        {renderBackground()}
        <div className="header-sphere">
          <div className="header-content">
            <button 
              className="back-button"
              onClick={prevStep}
              type="button"
            >
              ← Назад
            </button>
            <h1 className="register-title">Подтверждение</h1>
            <div className="step-indicator">4/4</div>
          </div>
        </div>
        
        <div className="register-form confirm-form">
          <div className="confirm-header">
            <div className="confirm-icon">📋</div>
            <h2 className="confirm-title">Проверьте данные</h2>
            <p className="confirm-subtitle">Убедитесь, что всё указано верно</p>
          </div>

          <div className="confirm-content">
            {/* Личные данные */}
            <div className="confirm-section">
              <div className="confirm-section-title">
                <span className="section-icon">👤</span>
                <span>Личные данные</span>
              </div>
              <div className="confirm-grid">
                <div className="confirm-item">
                  <span className="confirm-label">Имя:</span>
                  <span className="confirm-value">{formData.name}</span>
                </div>
                <div className="confirm-item">
                  <span className="confirm-label">Фамилия:</span>
                  <span className="confirm-value">{formData.surname}</span>
                </div>
                <div className="confirm-item">
                  <span className="confirm-label">Email:</span>
                  <span className="confirm-value">{formData.email}</span>
                </div>
                {formData.nick && (
                  <div className="confirm-item">
                    <span className="confirm-label">Никнейм:</span>
                    <span className="confirm-value">{formData.nick}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Интересы */}
            <div className="confirm-section">
              <div className="confirm-section-title">
                <span className="section-icon">🎯</span>
                <span>Интересы ({formData.categories.length})</span>
              </div>
              <div className="confirm-categories">
                {selectedCategoryNames.length > 0 ? (
                  selectedCategoryNames.map((name, index) => (
                    <span key={index} className="confirm-category-tag">
                      {name}
                    </span>
                  ))
                ) : (
                  <span className="confirm-empty">Не выбрано</span>
                )}
              </div>
            </div>
          </div>

          {error && <div className={`error-message ${isSuccess ? 'success' : ''}`}>{error}</div>}

          <div className="confirm-actions">
            <button 
              type="button" 
              className="register-button confirm-button"
              onClick={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <span className="button-loader"></span>
              ) : (
                'Завершить регистрацию'
              )}
            </button>
          </div>

          <div className="switch-auth">
            <p>Уже есть аккаунт? 
              <span 
                className="switch-link" 
                onClick={onSwitchToLogin}
              >
                Войти
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  };

  switch (step) {
    case 'personal':
      return renderPersonalInfoForm();
    case 'credentials':
      return renderCredentialsForm();
    case 'categories':
      return renderCategoriesForm();
    case 'confirm':
      return renderConfirmForm();
    default:
      return renderPersonalInfoForm();
  }
};

export default Register;