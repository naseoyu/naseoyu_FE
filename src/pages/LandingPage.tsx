import React from 'react';
import { AuthUser, PresetSampleDoc } from '../types';
import { CostCategoryTaxonomy } from '../components/cost/CostCategoryTaxonomy';
import { GpuSystemOverviewSection } from '../components/cost/GpuSystemOverviewSection';
import { GpuSpecGlossaryCard } from '../components/cost/GpuSpecGlossaryCard';
import { LandingHeroSection } from '../components/landing/LandingHeroSection';
import { SamplePresetsSection } from '../components/landing/SamplePresetsSection';
import { LandingCtaSection } from '../components/landing/LandingCtaSection';

interface LandingPageProps {
  onStartUpload: () => void;
  onSelectPreset: (preset: PresetSampleDoc) => void;
  authUser: AuthUser | null;
  savedHistoryCount: number;
  isAuthPopupOpen: boolean;
  onOpenAuthPopup: () => void;
  onCloseAuthPopup: () => void;
  onAuthSuccess?: (user: AuthUser) => void;
  onLogout: () => void;
  onViewSavedResults: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartUpload,
  onSelectPreset,
  authUser,
  savedHistoryCount,
  isAuthPopupOpen,
  onOpenAuthPopup,
  onCloseAuthPopup,
  onAuthSuccess,
  onLogout,
  onViewSavedResults,
}) => {
  return (
    <div className="w-full">
      {/* Hero Section (서비스 소개) */}
      <LandingHeroSection
        onStartUpload={onStartUpload}
        onSelectPreset={onSelectPreset}
        authUser={authUser}
        savedHistoryCount={savedHistoryCount}
        isAuthPopupOpen={isAuthPopupOpen}
        onOpenAuthPopup={onOpenAuthPopup}
        onCloseAuthPopup={onCloseAuthPopup}
        onAuthSuccess={onAuthSuccess}
        onLogout={onLogout}
        onViewSavedResults={onViewSavedResults}
      />

      {/* 25 Core Cost Taxonomy Overview Section */}
      <section className="py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-8">
          <div className="mb-8">
            <div className="text-xs font-bold text-[#2563EB] uppercase tracking-wider mb-2">
              Cost Intelligence Framework
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight">
              데이터센터 25대 핵심 비용 분석 체계
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed break-keep xl:whitespace-nowrap">
              전력료·인터넷 전용 회선비·수도광열비부터 감가상각비, 인건비, 외주용역비, 수선유지비, 소모품비, 지급 수수료, 보험 및 세금까지 10개 대분류 25개 항목으로 체계화해 센터 운영 비용 구조를 한눈에 확인할 수 있습니다.
            </p>
          </div>

          {/* Interactive Cost Taxonomy Component */}
          <CostCategoryTaxonomy />
        </div>
      </section>

      {/* GPU System Hardware Specifications Section */}
      <section className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-8">
          <div className="mb-10">
            <div className="text-xs font-bold text-[#2563EB] uppercase tracking-wider mb-2">
              Supported GPU System Architecture
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#172033] tracking-tight">
              지원 GPU 시스템 12종 표준 하드웨어 사양
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed break-keep xl:whitespace-nowrap">
              NVIDIA DGX 및 OEM HGX 12종 시스템의 주요 사양, 연산 구성, VRAM, HBM·NVLink 대역폭, 네트워크, 스토리지 구조, TDP, 시스템/랙 IT 전력 및 권장 냉각 방식을 비교 확인할 수 있습니다.
            </p>
          </div>

          <GpuSystemOverviewSection />
          <GpuSpecGlossaryCard />
        </div>
      </section>

      {/* Ready-to-Test Sample Documents Strip */}
      <SamplePresetsSection onSelectPreset={onSelectPreset} />

      {/* Enterprise Reliability Strip */}
      <LandingCtaSection onStartUpload={onStartUpload} />
    </div>
  );
};
