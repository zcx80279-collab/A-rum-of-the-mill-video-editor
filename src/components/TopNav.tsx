import React from 'react';
import { Home, Image, Film, Music, MessageSquare, Type, Sparkles, Check } from 'lucide-react';
export type WorkspaceMode = 'home' | 'photo' | 'video' | 'audio' | 'subtitle';
interface TopNavProps { mode: WorkspaceMode; onSelectMode: (mode: WorkspaceMode) => void; largeText: boolean; onToggleText: () => void; }
const tabs = [{id:'photo',label:'사진',icon:Image},{id:'video',label:'영상',icon:Film},{id:'audio',label:'음악',icon:Music},{id:'subtitle',label:'자막',icon:MessageSquare}] as const;
export const TopNav: React.FC<TopNavProps> = ({mode,onSelectMode,largeText,onToggleText}) => <header className="studio-header">
  <button className="studio-brand" onClick={() => onSelectMode('home')} aria-label="나의 미디어 작업실 처음으로"><span className="brand-icon"><Sparkles aria-hidden="true" /></span><span>나의 미디어<span className="brand-second"> 작업실</span></span></button>
  <nav className="studio-nav" aria-label="작업 선택"><button className="home-button" aria-current={mode === 'home' ? 'page' : undefined} onClick={() => onSelectMode('home')}><Home aria-hidden="true" /><span>처음으로</span></button>{mode !== 'home' && tabs.map(({id,label,icon:Icon}) => <button key={id} aria-current={mode === id ? 'page' : undefined} onClick={() => onSelectMode(id)}><Icon aria-hidden="true" /><span>{label}</span>{mode === id && <Check className="nav-check" aria-hidden="true" />}</button>)}</nav>
  <button className="text-size-button" aria-pressed={largeText} onClick={onToggleText}><Type aria-hidden="true" /><span>{largeText ? '글씨 기본 크기' : '글씨 더 크게'}</span></button>
</header>;
