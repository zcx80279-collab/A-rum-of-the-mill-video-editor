import React, { useEffect, useRef, useState } from 'react';
import { CalligraphyConfig } from './types/calligraphy';
import { TopNav, WorkspaceMode } from './components/TopNav';
import { CalligraphyCanvas } from './components/CalligraphyCanvas';
import { StudioControls } from './components/StudioControls';
import { VideoEditor } from './components/VideoEditor';
import { SubtitleStudio } from './components/SubtitleStudio';
import { AudioEditorStudio } from './components/AudioEditorStudio';
import { DownloadSection } from './components/DownloadSection';
import { exportCalligraphyToCanvas, downloadImage } from './utils/canvasExporter';
import { Image, Film, Music, MessageSquare, ArrowRight, Check, Download, RotateCcw, RotateCw, Eye, SlidersHorizontal, Upload } from 'lucide-react';

const DEFAULT_CONFIG: CalligraphyConfig = {
  displayMode: 'solo',
  soloText: '奉上',
  soloOrientation: 'horizontal',
  titleHanja: '',
  titleHangul: '',
  nameHanja: '',
  nameHangul: '',
  isTraditional: true,
  showHangul: false,
  showPinyin: false,
  pinyinText: '',
  subDedication: '',
  font: 'nanum_brush',
  ink: 'gold',
  customColor: '#F59E0B',
  paper: 'transparent',
  bgType: 'transparent',
  layout: 'horizontal',
  showSeals: false,
  activeSeals: ['seal_fengshang'],
  inkBleed: false,
  goldDust: false, // 금가루 효과 기본 꺼짐
  borderOrnament: false,
  scale: 1,

  // New Photo Editing & Layer Defaults
  hasCalligraphy: false, // 캘리그라피는 메뉴에서 생성할 시에만 등장
  imageLayers: [],
  selectedLayerId: null,
  drawingStrokes: [],
  canvasPreset: '1:1',
  canvasWidth: 1080,
  canvasHeight: 1080,
  activePhotoTool: 'transform',
  isDrawingMode: false,
  drawingTool: 'brush',
  brushColor: '#F59E0B',
  brushSize: 6,
  brushOpacity: 1,
  eraserSize: 24,
  photoRotation: 0,
  bgFlipX: false,
  bgFlipY: false,
};


const WORKSPACES = [
  { id: 'photo', title: '사진 꾸미기', description: '사진에 글씨를 넣고 꾸며요', icon: Image, detail: '글씨 · 자르기 · 그림 그리기', number: '01' },
  { id: 'video', title: '영상 편집', description: '영상을 자르고 음악을 넣어요', icon: Film, detail: '구간 자르기 · 음악 · 화면 꾸미기', number: '02' },
  { id: 'audio', title: '음악 편집', description: '필요한 부분을 자르고 이어 붙여요', icon: Music, detail: '음악 자르기 · 이어 붙이기', number: '03' },
  { id: 'subtitle', title: '자동 자막', description: '영상의 말을 자막으로 만들어요', icon: MessageSquare, detail: '음성 인식 · 번역 · 자막 꾸미기', number: '04' },
] as const;

export default function App() {
  const [config, setConfig] = useState<CalligraphyConfig>(DEFAULT_CONFIG);
  const configRef = useRef(config);
  const photoUploadRef = useRef<HTMLInputElement>(null);
  const historyRef = useRef<CalligraphyConfig[]>([]);
  const futureRef = useRef<CalligraphyConfig[]>([]);
  const lastEditRef = useRef(0);
  const [, setHistoryVersion] = useState(0);
  const [mode, setMode] = useState<WorkspaceMode>('home');
  const [visited, setVisited] = useState<string[]>([]);
  const [photoView, setPhotoView] = useState<'preview' | 'controls'>('controls');
  const [showExport, setShowExport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [subtitleBusy, setSubtitleBusy] = useState(false);
  const [notice, setNotice] = useState<{text: string; error?: boolean} | null>(null);
  const [largeText, setLargeText] = useState(() => {
    try { return localStorage.getItem('media-studio-large-text') === 'true'; } catch { return false; }
  });
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { try { localStorage.setItem('media-studio-large-text', String(largeText)); } catch {} }, [largeText]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), notice.error ? 12000 : 8000);
    return () => clearTimeout(timeout);
  }, [notice]);
  const selectMode = (next: WorkspaceMode) => {
    if (saving || videoBusy || subtitleBusy) { setNotice({text: '지금 작업 중이에요. 완료된 뒤 다른 화면으로 이동해 주세요.'}); return; }
    setMode(next);
    if (next !== 'home') setVisited(prev => prev.includes(next) ? prev : [...prev, next]);
    window.scrollTo({top: 0, behavior: 'instant'});
    requestAnimationFrame(() => titleRef.current?.focus());
  };
  const updateConfig = (updates: Partial<CalligraphyConfig>) => {
    if (updates.bgImage) setPhotoView('preview');
    const now = Date.now();
    if (now - lastEditRef.current > 450) {
      historyRef.current = [...historyRef.current.slice(-29), configRef.current];
    }
    lastEditRef.current = now;
    futureRef.current = [];
    const next = {...configRef.current, ...updates};
    configRef.current = next;
    setConfig(next);
    setHistoryVersion(v => v + 1);
  };
  const undo = () => {
    const previous = historyRef.current.pop();
    if (!previous) return;
    futureRef.current.push(configRef.current);
    configRef.current = previous; setConfig(previous); lastEditRef.current = 0;
    setHistoryVersion(v => v + 1);
  };
  const redo = () => {
    const next = futureRef.current.pop();
    if (!next) return;
    historyRef.current.push(configRef.current);
    configRef.current = next; setConfig(next); lastEditRef.current = 0;
    setHistoryVersion(v => v + 1);
  };
  const savePhoto = async () => {
    if (saving) return;
    setSaving(true);
    setNotice({text: '사진을 저장할 준비를 하고 있어요…'});
    try {
      await document.fonts.ready;
      const canvas = await exportCalligraphyToCanvas(configRef.current, null);
      downloadImage(canvas.toDataURL('image/png', 1), `사진_${Date.now()}.png`);
      setNotice({text: '사진 다운로드를 시작했어요. 기기의 다운로드 목록을 확인해 주세요.'});
    } catch {
      setNotice({text: '사진을 저장하지 못했어요. 사진 파일을 확인하고 다시 시도해 주세요.', error: true});
    } finally { setSaving(false); }
  };
  const hasPhotoContent = Boolean(config.bgImage || config.imageLayers?.length || config.hasCalligraphy || config.drawingStrokes?.length);
  const current = WORKSPACES.find(w => w.id === mode);
  return (
    <div className={`easy-studio mode-${mode} ${largeText ? 'large-text' : ''}`}>
      <a className="skip-link" href="#workspace-main">작업 화면으로 바로 가기</a>
      <TopNav mode={mode} onSelectMode={selectMode} largeText={largeText} onToggleText={() => setLargeText(v => !v)} />
      <main id="workspace-main" className={`workspace-main ${mode === 'home' ? 'home-main' : ''}`}>
        {mode === 'home' ? <section className="welcome-section">
          <div className="welcome-eyebrow"><span className="gold-dot" /> 나만의 작은 작업실</div>
          <h1 ref={titleRef} tabIndex={-1}>오늘은 무엇을<br className="small-screen-break" /> 만들어 볼까요?</h1>
          <p className="welcome-description">하고 싶은 작업을 골라 주세요.<br />사진과 음악을 불러와, 내 취향대로 천천히 꾸며요.</p>
          <div className="workspace-cards">{WORKSPACES.map(({id, title, description, icon: Icon, detail, number}) =>
            <button className={`workspace-card card-${id}`} key={id} onClick={() => selectMode(id)}>
              <div className="card-top"><span className="workspace-icon"><Icon aria-hidden="true" /></span><span className="card-number">{number}</span></div>
              <span className="card-art" aria-hidden="true" /><h2>{title}</h2><p>{description}</p><div className="card-bottom"><span>{detail}</span><ArrowRight aria-hidden="true" /></div>
            </button>)}</div>
          <div className="home-guidance"><Check aria-hidden="true" /><span>파일 불러오기 → 원하는 대로 편집 → 내 기기에 저장</span></div>
          <p className="home-footnote">자동 자막의 AI 기능은 API 키가 필요하며 사용 요금이 발생할 수 있어요.</p>
        </section> : <div className="workspace-heading">
          <span className="heading-icon" aria-hidden="true">{current && <current.icon />}</span><div className="heading-text"><span className="section-eyebrow">나의 미디어 작업실</span><h1 ref={titleRef} tabIndex={-1}>{current?.title}</h1><p>{current?.description}</p></div>
          <ol className="workflow-steps" aria-label="작업 순서"><li><span>1</span> 불러오기</li><li><span>2</span> 편집하기</li><li><span>3</span> 저장하기</li></ol>
        </div>}
        {visited.includes('photo') && <section hidden={mode !== 'photo'} aria-label="사진 편집 작업실">
          <div className="photo-action-bar"><button className="upload-action" onClick={() => photoUploadRef.current?.click()}><Upload aria-hidden="true" />사진 불러오기</button><div className="undo-group"><button disabled={!historyRef.current.length} onClick={undo}><RotateCcw aria-hidden="true" /> 되돌리기</button><button disabled={!futureRef.current.length} onClick={redo}><RotateCw aria-hidden="true" /> 다시 하기</button></div><button className="primary-action" disabled={saving || !hasPhotoContent} onClick={savePhoto}><Download aria-hidden="true" />{saving ? '저장 준비 중…' : '사진 저장'}</button></div>
          <div className="photo-mobile-switch" role="group" aria-label="사진 작업 화면 선택"><button aria-pressed={photoView === 'preview'} onClick={() => setPhotoView('preview')}><Eye aria-hidden="true" /> 사진 보기</button><button aria-pressed={photoView === 'controls'} onClick={() => setPhotoView('controls')}><SlidersHorizontal aria-hidden="true" /> 편집 도구</button></div>
          <div className={`photo-workspace photo-view-${photoView}`}>
            <div className="photo-preview"><div className="pane-title"><Eye aria-hidden="true" /><span>내 사진 미리보기</span><span className="live-badge">변경 즉시 반영</span></div>{!hasPhotoContent && <p className="empty-photo-hint">위의 ‘사진 불러오기’를 눌러 시작하세요.<br />글씨만 만들 때는 ‘글씨 넣기’를 골라 주세요.</p>}<CalligraphyCanvas config={config} onUpdateConfig={updateConfig} onOpenVideoEditor={() => selectMode('video')} compactToolbar /></div>
            <div className="photo-controls"><StudioControls config={config} onChange={updateConfig} uploadInputRef={photoUploadRef} /></div>
          </div>
          <details className="export-options" open={showExport} onToggle={e => setShowExport(e.currentTarget.open)}><summary>저장 옵션 더 보기 <span>크기 · 투명 배경 · 복사</span></summary><DownloadSection config={config} onUpdateConfig={updateConfig} /></details>
        </section>}
        {visited.includes('video') && <section hidden={mode !== 'video'} aria-label="영상 편집 작업실" className="editor-workspace"><VideoEditor config={config} onUpdateConfig={updateConfig} isActive={mode === 'video'} onBusyChange={setVideoBusy} /></section>}
        {visited.includes('audio') && <section hidden={mode !== 'audio'} aria-label="음악 편집 작업실" className="editor-workspace"><AudioEditorStudio isActive={mode === 'audio'} /></section>}
        {visited.includes('subtitle') && <section hidden={mode !== 'subtitle'} aria-label="자막 편집 작업실" className="editor-workspace"><SubtitleStudio isActive={mode === 'subtitle'} onBusyChange={setSubtitleBusy} /></section>}
      </main>
      {notice && <div className={`studio-notice ${notice.error ? 'notice-error' : ''}`} role={notice.error ? 'alert' : 'status'}><Check aria-hidden="true" /><span>{notice.text}</span><button aria-label="알림 닫기" onClick={() => setNotice(null)}>닫기</button></div>}
    </div>
  );
}
