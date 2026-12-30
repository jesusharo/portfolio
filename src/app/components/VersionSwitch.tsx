import { useNetworkState } from '../context/NetworkStateContext';
import { useLanguage } from '../context/LanguageContext';

/** Floating switch between the list home (A) and the cube home (B). */
export default function VersionSwitch() {
  const { homeVersion, setHomeVersion } = useNetworkState();
  const { t } = useLanguage();
  const isCube = homeVersion === 'b';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isCube}
      aria-label={t('versionSwitch')}
      title={t(isCube ? 'versionCube' : 'versionList')}
      onClick={() => setHomeVersion(isCube ? 'a' : 'b')}
      className="fixed bottom-[104px] left-1/2 z-30 flex h-11 -translate-x-1/2 cursor-pointer items-center rounded-full border border-white/20 bg-[rgba(48,48,48,0.85)] p-1 text-[0.85rem] font-semibold text-white outline-none backdrop-blur-md transition-colors hover:border-white/35 focus-visible:ring-2 focus-visible:ring-white/70 md:bottom-6 md:left-auto md:right-6 md:translate-x-0"
    >
      <span
        aria-hidden="true"
        className={`absolute left-1 top-1 h-[34px] w-11 rounded-full bg-[#d25d5f] transition-transform duration-300 ease-out motion-reduce:transition-none ${isCube ? 'translate-x-11' : ''}`}
      />
      <span aria-hidden="true" className={`relative w-11 text-center transition-opacity ${isCube ? 'opacity-60' : ''}`}>A</span>
      <span aria-hidden="true" className={`relative w-11 text-center transition-opacity ${isCube ? '' : 'opacity-60'}`}>B</span>
    </button>
  );
}
