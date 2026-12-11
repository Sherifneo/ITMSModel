import React, { useState, useRef } from 'react';
import { useStore } from '../store.jsx';
import { Modal } from '../ui.jsx';

export function ProfileSettings({ onClose }) {
  const { tr, lang, user, fetchUsers } = useStore();
  const [busy, setBusy] = useState(false);
  const [titleEn, setTitleEn] = useState(user.title_en || '');
  const [titleAr, setTitleAr] = useState(user.title_ar || '');
  const [bio, setBio] = useState(user.bio || '');
  const fileInputRef = useRef(null);

  const API = import.meta.env.VITE_API || 'http://localhost:3001';

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const token = localStorage.getItem('pmts_token');
      // Save text details
      await fetch(`${API}/users/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ titleEn, titleAr, bio })
      });
      
      // Save avatar if selected
      if (fileInputRef.current.files.length > 0) {
        const formData = new FormData();
        formData.append('avatar', fileInputRef.current.files[0]);
        await fetch(`${API}/users/me/avatar`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData
        });
      }
      
      await fetchUsers(); // Refresh store users to get new avatar and bio
      onClose();
    } catch (err) {
      alert('Error updating profile');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Profile Personalization" onClose={onClose}>
      <form onSubmit={handleSave}>
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, alignItems: 'center' }}>
          <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--glass-bg)', overflow: 'hidden', border: '2px solid var(--accent)' }}>
             {user.avatar_url ? 
                <img src={`${API}/users/avatars/${user.avatar_url}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> 
                : <div style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: 'var(--ink-2)', fontSize: 24 }}>👤</div>
             }
          </div>
          <div style={{ flex: 1 }}>
            <label className="fld">Profile Image (Max 2MB)</label>
            <input type="file" ref={fileInputRef} accept="image/jpeg, image/png" className="input" style={{ padding: 8 }} />
          </div>
        </div>
        
        <label className="fld">English Title</label>
        <input className="input" value={titleEn} onChange={e => setTitleEn(e.target.value)} />
        
        <label className="fld">Arabic Title</label>
        <input className="input" value={titleAr} onChange={e => setTitleAr(e.target.value)} dir="rtl" />
        
        <label className="fld">Bio / About Me</label>
        <textarea className="input" value={bio} onChange={e => setBio(e.target.value)} rows={3} style={{ resize: 'vertical' }} />

        <div className="modal-actions" style={{ marginTop: 24 }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>{tr('cancel')}</button>
          <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Profile'}</button>
        </div>
      </form>
    </Modal>
  );
}
