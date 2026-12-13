import React, { useState } from 'react';
import { CalligraphyConfig } from '../types/calligraphy';
import { exportCalligraphyToCanvas, downloadImage, copyCanvasToClipboard } from '../utils/canvasExporter';
import { Download, Copy, Check, Image as ImageIcon, Smartphone, Sparkles, Monitor } from 'lucide-react';

interface DownloadSectionProps {
  config: CalligraphyConfig;
  onUpdateConfig: (updates: Partial<CalligraphyConfig>) => void;
}

export const DownloadSection: React.FC<DownloadSectionProps> = ({ config, onUpdateConfig }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const handleDownload = async (customLayout?: CalligraphyConfig['layout']) => {
    setIsExporting(true);
    setDownloadSuccess(false);

    try {
      const activeConfig = customLayout ? { ...config, layout: customLayout } : config;
      const canvas = await exportCalligraphyToCanvas(activeConfig, null);
      const dataUrl = canvas.toDataURL('image/png', 1.0);

      const label = activeConfig.displayMode === 'solo' 
        ? `단독_${(activeConfig.soloText || '글자').slice(0, 10)}`
        : '봉상_류우녕_합동';
      const filename = `캘리그라피_${label}_${activeConfig.layout}_${Date.now()}.png`;
      downloadImage(dataUrl, filename);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Download failed', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadTransparent = async () => {
    setIsExporting(true);
    setDownloadSuccess(false);

    try {
      const activeConfig: CalligraphyConfig = {
        ...config,
        paper: 'transparent',
        borderOrnament: false,
      };
      const canvas = await exportCalligraphyToCanvas(activeConfig, null);
      const dataUrl = canvas.toDataURL('image/png', 1.0);

      const label = activeConfig.displayMode === 'solo' 
        ? `단독_${(activeConfig.soloText || '글자').slice(0, 10)}`
        : '봉상_류우녕_합동';
      const filename = `캘리그라피_투명_${label}_${Date.now()}.png`;
      downloadImage(dataUrl, filename);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Download failed', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyClipboard = async () => {
    setIsExporting(true);
    try {
      const canvas = await exportCalligraphyToCanvas(config, null);
      const success = await copyCanvasToClipboard(canvas);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      }
    } catch (err) {
      console.error('Copy failed', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full bg-stone-900/60 border border-stone-800 rounded-xl p-6 backdrop-blur-sm space-y-6">
      <div className="border-b border-stone-800 pb-4">
        <h3 className="text-xl font-bold font-kr-serif text-stone-100 flex items-center gap-2">
          <Download className="w-5 h-5 text-amber-400" />
          사진 저장 옵션
        </h3>
        <p className="text-xs text-stone-400 mt-1">
          인쇄, 배경화면, 영상 자막 합성용 무지 투명 PNG 등 다양한 규격으로 무손실 저장됩니다.
        </p>
      </div>

      {/* Main Download Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Option 1: Current Active Canvas */}
        <div className="p-4 rounded-lg border border-amber-500/40 bg-amber-500/5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-amber-400 px-2 py-0.5 rounded bg-amber-500/10">
                현재 설정 화면
              </span>
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <h4 className="text-sm font-bold text-stone-100">
              현재 캔버스 다운로드
            </h4>
            <p className="text-xs text-stone-400 mt-1">
              설정된 레이아웃과 배경 재질 그대로 저장
            </p>
          </div>

          <div className="mt-4 space-y-2">
            <button
              onClick={() => handleDownload()}
              disabled={isExporting}
              className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? '저장 중...' : 'PNG 다운로드'}</span>
            </button>

            <button
              onClick={handleCopyClipboard}
              disabled={isExporting}
              className="w-full py-1.5 px-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-medium transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">복사 완료!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>클립보드 복사</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Option 2: Pure Transparent Cutout */}
        <div className="p-4 rounded-lg border border-cyan-500/40 bg-cyan-950/20 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-cyan-400 px-2 py-0.5 rounded bg-cyan-500/10">
                100% 무지 투명
              </span>
              <span className="w-4 h-4 rounded-xs border border-dashed border-cyan-400 opacity-80" />
            </div>
            <h4 className="text-sm font-bold text-stone-100">
              무지 투명 배경 PNG
            </h4>
            <p className="text-xs text-stone-400 mt-1">
              배경 없는 순수 글자 컷아웃 (영상·스티커·굿즈용)
            </p>
          </div>

          <div className="mt-4">
            <button
              onClick={handleDownloadTransparent}
              disabled={isExporting}
              className="w-full py-2 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-stone-950 text-xs font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>투명 PNG 저장</span>
            </button>
          </div>
        </div>

        {/* Option 2: Mobile Wallpaper Edition */}
        <div className="p-5 rounded-lg border border-stone-800 bg-stone-900/40 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-stone-400 px-2 py-0.5 rounded bg-stone-800">
                9:16 세로형
              </span>
              <Smartphone className="w-4 h-4 text-stone-400" />
            </div>
            <h4 className="text-base font-bold text-stone-200">
              스마트폰 잠금화면 에디션
            </h4>
            <p className="text-xs text-stone-400 mt-1">
              아이폰 및 갤럭시 잠금화면 최적화 비율 (1080 × 1920)로 렌더링
            </p>
          </div>

          <div className="mt-5">
            <button
              onClick={() => handleDownload('mobile')}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 border border-stone-700"
            >
              <Smartphone className="w-4 h-4 text-amber-400" />
              <span>모바일 배경화면 저장</span>
            </button>
          </div>
        </div>

        {/* Option 3: Traditional Scroll Edition */}
        <div className="p-5 rounded-lg border border-stone-800 bg-stone-900/40 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-stone-400 px-2 py-0.5 rounded bg-stone-800">
                전통 세로 족자
              </span>
              <Monitor className="w-4 h-4 text-stone-400" />
            </div>
            <h4 className="text-base font-bold text-stone-200">
              족자 액자 에디션
            </h4>
            <p className="text-xs text-stone-400 mt-1">
              상하 표구 비단 족자 및 정통 낙관 배치 (1200 × 2000)로 렌더링
            </p>
          </div>

          <div className="mt-5">
            <button
              onClick={() => handleDownload('vertical_scroll')}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 border border-stone-700"
            >
              <ImageIcon className="w-4 h-4 text-amber-400" />
              <span>전통 족자 이미지 저장</span>
            </button>
          </div>
        </div>
      </div>

      {downloadSuccess && (
        <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>이미지가 브라우저 다운로드 폴더에 성공적으로 저장되었습니다!</span>
        </div>
      )}
    </div>
  );
};
