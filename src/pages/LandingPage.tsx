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
              한눈에 보는 25개 운영 비용 구성
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed break-keep xl:whitespace-nowrap">
              AI 데이터센터 운영을 구성하는 10개 대분류·25개 세부 비용 항목입니다. 아래 탭을 눌러 카테고리별 산출 기준을 확인해 보세요.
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
              한눈에 보는 12종 GPU 시스템 표준 사양
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed break-keep xl:whitespace-nowrap">
              NVIDIA DGX 및 OEM HGX 12종 시스템의 하드웨어 사양을 정리했습니다. 아래 목록에서 시스템을 선택해 연산 구성, GPU·메모리, 네트워크, 스토리지, 전력 및 냉각 방식을 비교해 보세요.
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
