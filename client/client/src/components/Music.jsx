import React from 'react';
import './Music.css';
import SocialSidebarLayout from './SocialSidebarLayout';

function Music({ currentUser, isMobile }) {
  return (
    <SocialSidebarLayout currentUser={currentUser} activeItem="music">
      <div className="music-container">
        <div className="music-header">
          <h1>Музыка</h1>
        </div>

        <div className="music-content">
          <div className="music-placeholder">
            <h2>🎵 Музыка</h2>
            <p>Раздел в разработке</p>
          </div>
        </div>
      </div>
    </SocialSidebarLayout>
  );
}

export default Music;
