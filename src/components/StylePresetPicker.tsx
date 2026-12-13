import React from 'react';
import { PRESET_COLLECTION } from '../data/presets';
import { CalligraphyConfig, PresetStyle } from '../types/calligraphy';
import { Sparkles, Check } from 'lucide-react';

interface StylePresetPickerProps {
  currentConfig: CalligraphyConfig;
  onSelectPreset: (preset: PresetStyle) => void;
}

export const StylePresetPicker: React.FC<StylePresetPickerProps> = ({
  currentConfig,
  onSelectPreset,
}) => {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold font-kr-serif text-stone-100 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            엄선된 캘리그라피 컬렉션 (Master Presets)
          </h2>
          <p className="text-xs text-stone-400 mt-1">
            원하는 테마를 클릭하면 서체·지면·색상·배치 구도가 최적화되어 즉시 적용됩니다.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {PRESET_COLLECTION.map((preset) => {
          const isSelected =
            currentConfig.layout === preset.config.layout &&
            currentConfig.font === preset.config.font &&
            currentConfig.ink === preset.config.ink &&
            currentConfig.paper === preset.config.paper;

          return (
            <button
              key={preset.id}
              onClick={() => onSelectPreset(preset)}
              className={`group relative text-left p-5 rounded-xl border transition-all duration-200 overflow-hidden flex flex-col justify-between ${
                isSelected
                  ? 'border-amber-500 bg-stone-900/90 shadow-lg shadow-amber-500/10 ring-1 ring-amber-500/50'
                  : 'border-stone-800 bg-stone-900/40 hover:border-stone-700 hover:bg-stone-900/70'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-stone-800 text-amber-400 border border-stone-700">
                    {preset.badge}
                  </span>
                  {isSelected && (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                      <Check className="w-3.5 h-3.5" />
                      적용중
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-stone-100 group-hover:text-amber-300 transition-colors">
                  {preset.name}
                </h3>
                <p className="text-xs text-stone-400 font-medium mt-0.5">
                  {preset.subtitle}
                </p>
                <p className="text-xs text-stone-500 mt-2 line-clamp-2 leading-relaxed">
                  {preset.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between text-[11px] text-stone-400">
                <span>
                  레이아웃:{' '}
                  {preset.config.layout === 'horizontal'
                    ? '가로 편액'
                    : preset.config.layout === 'vertical_scroll'
                    ? '세로 족자'
                    : preset.config.layout === 'poster'
                    ? '모던 포스터'
                    : preset.config.layout === 'framed'
                    ? '원목 액자'
                    : '9:16 모바일'}
                </span>
                <span className="text-amber-400/90 group-hover:translate-x-0.5 transition-transform">
                  선택하기 &rarr;
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
