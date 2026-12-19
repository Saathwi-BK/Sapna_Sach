import React, { useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useVoice } from '../../hooks/useVoice';
import { AIBox, InlineSpeak, PageHeader, PrimaryButton, SecondaryButton } from '../../components/ui/Buttons';
import { MicButton } from '../../components/voice/VoiceControls';
import { Seo } from '../../components/seo/Seo';

import { JOBS, PRICE_CHIPS, categoryFromSkill, problemChips } from '../../lib/jobs';

const CITIES = ['bengaluru', 'mysuru', 'chennai', 'jaipur', 'kolkata', 'lucknow'];

// The answer buttons follow the work picked in the first question (a tailor sees blouse prices,
// a baker sees cake prices and the FSSAI food licence, and so on). Labels are in the app language.
const QUESTIONS = [
  { key: 'skill', promptKey: 'profile.q1', chips: () => JOBS.map((j) => `ui.job.${j}`) },
  { key: 'charge', promptKey: 'profile.q2', chips: (job) => [...PRICE_CHIPS[job || ''], 'ui.chip.notSure'] },
  { key: 'challenge', promptKey: 'profile.q3', chips: (job) => problemChips(job) },
  { key: 'city', promptKey: 'profile.q4', chips: () => CITIES.map((c) => `ui.city.${c}`) },
];

export function ProfilePage() {
  const { state, saveProfile, showToast, t } = useApp();
  const [params] = useSearchParams();
  // beginner: no business yet → Start (ideas, plan, lessons). selling: has one → set up the shop.
  const stage = params.get('stage') || state.user?.stage || 'beginner';
  const { speak } = useVoice(state.lang);
  const navigate = useNavigate();

  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState({
    skill: state.user?.skill || '',
    charge: state.user?.charge || '',
    challenge: state.user?.challenge || '',
    city: state.user?.city || '',
  });
  const [showSummary, setShowSummary] = useState(false);

  const currentQ = QUESTIONS[stepIdx];
  const job = categoryFromSkill(answers.skill);
  const chips = currentQ.chips(job).map((k) => t(k));

  useEffect(() => {
    if (!showSummary && state.a11yMode) {
      speak(t(currentQ.promptKey));
    }
  }, [stepIdx, showSummary, state.a11yMode]);

  const handleNext = () => {
    if (stepIdx < QUESTIONS.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      setShowSummary(true);
    }
  };

  const handleFinish = async () => {
    try {
      await saveProfile({ ...answers, stage });
    } catch (e) {
      showToast(e?.message || t('ui.common.saveError'));
      return;
    }
    navigate(stage === 'selling' ? '/onboarding/shop' : '/start');
  };

  return (
    <div>
      <Seo title={`${t('profile.title')} | Sapne Sach`} canonicalPath="/onboarding/profile" noindex />
      <PageHeader
        title={t('profile.title')}
        subtitle={!showSummary ? t('profile.step', { current: stepIdx + 1, total: QUESTIONS.length }) : undefined}
        backTo={() => (showSummary ? setShowSummary(false) : stepIdx > 0 ? setStepIdx(stepIdx - 1) : navigate('/welcome'))}
        rightSlot={
          <button
            type="button"
            className="ss-chip"
            onClick={() => navigate('/home')}
          >
            {t('common.skip')}
          </button>
        }
      />

      <div className="page-pad">
        {/* Progress Dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }} aria-label="Progress">
          {QUESTIONS.map((q, idx) => (
            <span
              key={q.key}
              style={{
                width: idx === stepIdx && !showSummary ? 28 : 10,
                height: 10,
                borderRadius: 99,
                background: idx <= stepIdx || showSummary ? 'var(--saffron-500)' : 'var(--line)',
                transition: 'all 200ms',
              }}
            />
          ))}
        </div>

        {!showSummary ? (
          <div className="ss-card" style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
              <h2 style={{ fontSize: 'var(--fs-h2)' }}>{t(currentQ.promptKey)}</h2>
              <InlineSpeak text={t(currentQ.promptKey)} />
            </div>

            <MicButton
              value={answers[currentQ.key]}
              onChange={(val) => setAnswers((prev) => ({ ...prev, [currentQ.key]: val }))}
              suggestions={chips}
            />
            {stepIdx > 0 && stepIdx < 3 && !job && (
              <p style={{ color: 'var(--ink-500)', fontSize: 'var(--fs-small)', textAlign: 'center' }}>{t('ui.prof.jobHint')}</p>
            )}

            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              {stepIdx > 0 && (
                <SecondaryButton compact onClick={() => setStepIdx((i) => i - 1)}>
                  {t('common.back')}
                </SecondaryButton>
              )}
              <PrimaryButton icon={ArrowRight} onClick={handleNext}>
                {t('common.next')}
              </PrimaryButton>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <AIBox
              title={t('profile.summaryTitle')}
              speakText={`${answers.skill}. ${answers.charge}. ${answers.challenge}. ${answers.city}`}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {QUESTIONS.map((q, idx) => (
                  <div
                    key={q.key}
                    style={{
                      background: 'var(--white)',
                      borderRadius: 12,
                      padding: '10px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 'var(--fs-caption)', fontWeight: 500, color: 'var(--ink-500)' }}>{t(q.promptKey)}</div>
                      <strong style={{ color: 'var(--indigo-900)' }}>{answers[q.key] || '—'}</strong>
                    </div>
                    <button
                      type="button"
                      className="ss-chip"
                      onClick={() => {
                        setStepIdx(idx);
                        setShowSummary(false);
                      }}
                    >
                      {t('common.edit')}
                    </button>
                  </div>
                ))}
              </div>
            </AIBox>

            <PrimaryButton icon={Check} onClick={handleFinish}>
              {t('profile.saveAndContinue')}
            </PrimaryButton>
          </div>
        )}
      </div>
    </div>
  );
}
