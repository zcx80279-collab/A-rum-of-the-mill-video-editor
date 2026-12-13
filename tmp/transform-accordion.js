const fs = require('fs');

const filePath = 'src/components/VideoEditor.tsx';
let code = fs.readFileSync(filePath, 'utf8');

const t0 = '      {/* SECTION 2 (BOTTOM):';
const t1 = '        {/* TAB 0: 3개 동영상 동시 편집 & 레이어 합성 (1번 밑, 2번 중간, 3번 위) */}';
const t1_start = "{activeBottomTab === 'video_layers' && (";
const t2 = '        {/* TAB 1: 정밀 자르기 & 큼직한 타임라인 */}';
const t2_start = "{activeBottomTab === 'trim' && (";
const t3 = '        {/* TAB 2: 노래 삽입 & 소리 믹싱 */}';
const t3_start = "{activeBottomTab === 'music' && (";
const t4 = '        {/* TAB 3: 영상 보정 & 필터 */}';
const t4_start = "{activeBottomTab === 'style' && (";
const t5 = '      {/* SECTION 3: 완성한 작품 보관함 (최대 5개까지 보관 후 편집이나 저장 가능기능) */}';
const endApp = '    </div>\n  );\n};';

const p0 = code.indexOf(t0);
const p1 = code.indexOf(t1);
const p2 = code.indexOf(t2);
const p3 = code.indexOf(t3);
const p4 = code.indexOf(t4);
const p5 = code.indexOf(t5);
const pEnd = code.indexOf(endApp);

if (p0 === -1 || p1 === -1 || p2 === -1 || p3 === -1 || p4 === -1 || p5 === -1 || pEnd === -1) {
  console.error('Failed to locate anchors:', { p0, p1, p2, p3, p4, p5, pEnd });
  process.exit(1);
}

const body1 = code.substring(code.indexOf(t1_start, p1) + t1_start.length, code.lastIndexOf(')}', p2)).trim();
const body2 = code.substring(code.indexOf(t2_start, p2) + t2_start.length, code.lastIndexOf(')}', p3)).trim();
const body3 = code.substring(code.indexOf(t3_start, p3) + t3_start.length, code.lastIndexOf(')}', p4)).trim();
const body4 = code.substring(code.indexOf(t4_start, p4) + t4_start.length, code.lastIndexOf(')}', p5)).trim();

const storageTag = '<div className="bg-stone-900 border border-stone-800 rounded-3xl p-5 sm:p-6 flex flex-col gap-5 shadow-2xl w-full">';
const storageStart = code.indexOf(storageTag, p5) + storageTag.length;
const body5 = code.substring(storageStart, code.lastIndexOf('</div>', pEnd)).trim();

const newAccordionSection = `      {/* ========================================================================================= */}
      {/* SECTION 2 (ACCORDION SUITE): 직관적인 아코디언 편집 스튜디오 */}
      {/* ========================================================================================= */}
      <div className="flex flex-col gap-4 w-full">
        {/* Accordion Master Bar: Quick Jump, Status & Expand/Collapse All */}
        <div className="bg-stone-900/95 border border-stone-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xl backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-extrabold text-stone-100 flex items-center gap-2">
                  <span>영상 편집 아코디언 스튜디오</span>
                  <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    아코디언 UI
                  </span>
                </h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-stone-800 text-amber-400 font-mono font-bold border border-stone-700">
                  {openAccordionIds.length}/5개 패널 열림
                </span>
              </div>
              <p className="text-xs text-stone-400">
                원하는 패널을 클릭하여 동시에 여러 개를 펼치거나 접으며 편리하고 직관적으로 작업할 수 있습니다.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Quick Navigation Jump Pills */}
            <div className="hidden md:flex items-center gap-1.5 bg-stone-950 p-1.5 rounded-xl border border-stone-800 text-xs">
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('video_layers')}
                className={\`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 \${
                  isAccordionOpen('video_layers')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }\`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>1. 레이어 ({currentVideoLayers.filter((l) => l.videoUrl && l.visible).length}/3)</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('trim')}
                className={\`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 \${
                  isAccordionOpen('trim')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }\`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>2. 자르기 ({trimDuration.toFixed(1)}s)</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('music')}
                className={\`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 \${
                  isAccordionOpen('music')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }\`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>3. 음악 ({currentAudioTracks.filter((t) => t.url).length}/3)</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('style')}
                className={\`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 \${
                  isAccordionOpen('style')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }\`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>4. 필터</span>
              </button>
              <button
                type="button"
                onClick={() => openAndScrollToAccordion('storage')}
                className={\`px-2.5 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 \${
                  isAccordionOpen('storage')
                    ? 'bg-amber-500 text-stone-950 font-black shadow-sm'
                    : 'text-stone-400 hover:text-stone-200 hover:bg-stone-900'
                }\`}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>5. 보관함 ({savedCreations.length})</span>
              </button>
            </div>

            {/* Expand / Collapse All Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={expandAllAccordions}
                className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-200 rounded-xl text-xs font-bold transition-all border border-stone-700 flex items-center gap-1.5 shadow-sm"
                title="모든 아코디언 패널 펼치기"
              >
                <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
                <span>모두 펼치기</span>
              </button>
              <button
                type="button"
                onClick={collapseAllAccordions}
                className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 active:scale-95 text-stone-300 rounded-xl text-xs font-bold transition-all border border-stone-700 flex items-center gap-1.5 shadow-sm"
                title="모든 아코디언 패널 접기"
              >
                <ChevronUp className="w-3.5 h-3.5 text-stone-400" />
                <span>모두 접기</span>
              </button>
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 1: 📹 3개 동영상 & 이미지 레이어 합성 (1번 밑 ~ 3번 위) */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-video_layers"
          className={\`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden \${
            isAccordionOpen('video_layers')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }\`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('video_layers')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={\`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 \${
                isAccordionOpen('video_layers')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }\`}>
                <Layers className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    1. 3개 동영상 & 이미지 레이어 합성 (1번 밑 ~ 3번 위)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                    {currentVideoLayers.filter((l) => l.videoUrl && l.visible).length}/3 활성
                  </span>
                  <span className="text-[11px] text-stone-400 hidden sm:inline">
                    • 선택: <strong className="text-amber-400">{activeVideoTrackIndex + 1}번 레이어</strong>
                  </span>
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  1번 베이스 위에 2번, 3번 영상을 겹쳐서 동시에 재생하고, 각 레이어별 구간과 오디오를 정밀하게 조절합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={\`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 \${
                isAccordionOpen('video_layers')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }\`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('video_layers') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              ` + body1 + `
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 2: ✂️ 동영상 정밀 구간 자르기 & 컷신 이어붙이기 */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-trim"
          className={\`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden \${
            isAccordionOpen('trim')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }\`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('trim')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={\`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 \${
                isAccordionOpen('trim')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }\`}>
                <Scissors className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    2. 동영상 정밀 구간 자르기 & 컷신 이어붙이기
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                    선택 구간: {trimDuration.toFixed(2)}초
                  </span>
                  {cutscenes.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[11px] font-mono font-bold border border-sky-500/30">
                      컷신 {cutscenes.length}개 ({totalStitchDuration.toFixed(1)}초)
                    </span>
                  )}
                  {videoConfig.markers.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-mono font-bold border border-emerald-500/30">
                      마커 {videoConfig.markers.length}개
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  타임라인 필름스트립과 양옆 네모 핸들로 구간을 자르고 마커를 찍거나 여러 컷신을 이어붙입니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={\`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 \${
                isAccordionOpen('trim')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }\`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('trim') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              ` + body2 + `
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 3: 🎵 노래 삽입 & 멀티 오디오 믹싱 (최대 3개 트랙) */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-music"
          className={\`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden \${
            isAccordionOpen('music')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }\`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('music')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={\`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 \${
                isAccordionOpen('music')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }\`}>
                <Music className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    3. 노래 삽입 & 멀티 오디오 믹싱 (최대 3개 트랙)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                    {currentAudioTracks.filter((t) => t.url).length}/3 트랙 음원 로드됨
                  </span>
                  {videoConfig.videoMuted && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[11px] font-bold border border-rose-500/30">
                      원래 소리 음소거
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  영상 원래 소리와 최대 3개 배경음악/효과음을 자유롭게 믹싱하고 볼륨, 페이드, EQ를 조절합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={\`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 \${
                isAccordionOpen('music')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }\`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('music') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              ` + body3 + `
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 4: 🎨 영상 보정 & 시네마틱 컬러 필터 */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-style"
          className={\`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden \${
            isAccordionOpen('style')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }\`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('style')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={\`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 \${
                isAccordionOpen('style')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }\`}>
                <Sliders className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    4. 영상 보정 & 시네마틱 컬러 필터
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold border border-amber-500/30">
                    필터: {videoConfig.filterPreset}
                  </span>
                  <span className="text-[11px] text-stone-400 hidden sm:inline">
                    • 밝기 {videoConfig.brightness}% / 대비 {videoConfig.contrast}%
                  </span>
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  모노크롬, 빈티지, 골드 시네마 등 감성 필터와 밝기/대비/채도 미세 조절을 적용합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={\`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 \${
                isAccordionOpen('style')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }\`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('style') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              ` + body4 + `
            </div>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        {/* ACCORDION 5: 📂 완성 작품 보관함 (최대 5개 슬롯 저장 & 내보내기) */}
        {/* ------------------------------------------------------------- */}
        <div
          id="accordion-storage"
          className={\`bg-stone-900 border rounded-2xl shadow-xl transition-all duration-200 overflow-hidden \${
            isAccordionOpen('storage')
              ? 'border-amber-500/50 ring-1 ring-amber-500/30'
              : 'border-stone-800 hover:border-stone-700'
          }\`}
        >
          {/* Header */}
          <button
            type="button"
            onClick={() => toggleAccordion('storage')}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors bg-stone-900 hover:bg-stone-850"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className={\`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 \${
                isAccordionOpen('storage')
                  ? 'bg-amber-500 text-stone-950 font-black shadow-md'
                  : 'bg-stone-800 text-amber-400 border border-stone-700'
              }\`}>
                <Archive className="w-5 h-5" />
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm sm:text-base font-extrabold text-stone-100">
                    5. 완성 작품 보관함 (최대 5개 슬롯 저장 & 내보내기)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold border border-amber-500/30">
                    {savedCreations.length} / 5개 보관됨
                  </span>
                </div>
                <p className="text-xs text-stone-400 line-clamp-1">
                  현재 편집한 작품을 슬롯에 안전하게 보관하고 언제든 다시 불러오거나 비디오 파일로 다운로드합니다.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className={\`w-8 h-8 rounded-full flex items-center justify-center border transition-transform duration-200 \${
                isAccordionOpen('storage')
                  ? 'rotate-180 bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'rotate-0 bg-stone-800 text-stone-400 border-stone-700'
              }\`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>

          {/* Body */}
          {isAccordionOpen('storage') && (
            <div className="p-5 sm:p-6 border-t border-stone-800/80 bg-stone-950/40 flex flex-col gap-6">
              ` + body5 + `
            </div>
          )}
        </div>
      </div>
`;

code = code.substring(0, p0) + newAccordionSection + code.substring(pEnd);
fs.writeFileSync(filePath, code, 'utf8');
console.log('Successfully transformed video editing UI to Accordion Suite!');
