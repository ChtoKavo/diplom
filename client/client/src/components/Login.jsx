import React, { useState } from 'react';
import './Login.css';

const Login = ({ onLogin, onSwitchToRegister }) => {
  const [formData, setFormData] = useState({
    login: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const API_BASE_URL = 'http://151.247.196.66:5001';

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = {
        login: formData.login,
        password: formData.password,
        email: formData.login
      };

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok) {
        if (data && data.user_id && data.name && data.email) {
          setError(''); // Очищаем ошибку перед входом
          onLogin(data);
        } else {
          throw new Error('Некорректные данные пользователя в ответе сервера');
        }
      } else {
        setError(data.error || 'Ошибка входа');
      }
    } catch (error) {
      console.error('Ошибка входа:', error);
      setError(error.message || 'Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-background">
        <div className="sphere-1"></div>
        <div className="sphere-2"></div>
        <div className="sphere-3"></div>
      </div>
      
      <div className="header-sphere">
        <div className="header-content">
          <h1 className="login-title">Вход</h1>
        </div>
      </div>
      
      <div className="login-form">
        <form onSubmit={handleSubmit} className="form-login">
          <div className="form-group">
            <input
              className='inputlol'
              type="text"
              id="login"
              name="login"
              value={formData.login}
              onChange={handleChange}
              required
              placeholder="Введите ваш логин*"
              disabled={loading}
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
              placeholder="Введите ваш пароль*"
              disabled={loading}
            />
          </div>

          {error && <div className="error-message">{error}</div>}

          <button 
            type="submit" 
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Вход...' : 'Войти'}
          </button>
        </form>

        <div className="switch-auth">
          <p>Нет аккаунта? 
            <span 
              className="switch-link" 
              onClick={onSwitchToRegister}
            >
              Зарегистрироваться
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;