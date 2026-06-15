import React, { useState, useEffect } from 'react';
import './Register.css';

const Register = ({ onRegister, onSwitchToLogin, onSuccess }) => {
  useEffect(() => {
    const originalTitle = document.title;
    document.title = 'Регистрация | ChillOut';
    return () => {
      document.title = originalTitle;
    };
  }, []);

  const [formData, setFormData] = useState({
    name: '',
    surname: '',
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

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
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
    if (!acceptedTerms) {
      setError('Необходимо подтвердить согласие на обработку персональных данных');
      return false;
    }
    return true;
  };

  const validateCredentials = () => {
    if (!formData.nick.trim()) {
      setError('Никнейм обязателен для заполнения');
      return false;
    }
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
      case 'confirm':
        setStep('credentials');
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
          nick: formData.nick,
          email: `${formData.nick.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'user'}_${Date.now()}@no-email.local`,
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
      
      <div className="register-form">
        <div className="header-content">
          <button 
            className="back-button"
            onClick={onSwitchToLogin}
            type="button"
          >
            ←
          </button>
          <h1 className="register-title">Регистрация</h1>
          <div className="step-indicator">Шаг 1: Личные данные</div>
        </div>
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
      
      <div className="register-form">
        <div className="header-content">
          <button 
            className="back-button"
            onClick={prevStep}
            type="button"
          >
            ←
          </button>
          <h1 className="register-title">Регистрация</h1>
          <div className="step-indicator">Шаг 2: Безопасность</div>
        </div>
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

  /* Categories step removed */

  const renderConfirmForm = () => (
    <div className="register-container">
      {renderBackground()}
      
      <div className="register-form confirm-form">
        <div className="header-content">
          <button 
            className="back-button"
            onClick={prevStep}
            type="button"
          >
            ←
          </button>
          <h1 className="register-title">Регистрация</h1>
          <div className="step-indicator">Шаг 3: Подтверждение</div>
        </div>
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

  switch (step) {
    case 'personal':
      return renderPersonalInfoForm();
    case 'credentials':
      return renderCredentialsForm();
    case 'confirm':
      return renderConfirmForm();
    default:
      return renderPersonalInfoForm();
  }
};

export default Register;