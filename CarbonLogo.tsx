import carbonLogoBlue from '../assets/images/carbon_logo_blue_1796032245525.jpg';

interface CarbonLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

export function CarbonLogo({ size = 36, showWordmark = true, subtitle }: CarbonLogoProps) {
  return (
    <div className="flex items-center gap-3 select-none shrink-0">
      <img
        src={carbonLogoBlue}
        alt="CARBON PLAYER"
        style={{ width: size, height: size }}
        className="rounded-full object-cover shrink-0 bg-black shadow-[0_0_16px_rgba(22,119,255,0.5)] ring-1 ring-[#38BDF8]/40"
      />
      {showWordmark && (
        <div className="min-w-0">
          <div className="font-display text-[15px] font-bold tracking-[0.06em] text-white whitespace-nowrap leading-none">
            CARBON PLAYER
          </div>
          {subtitle && (
            <div className="text-[11px] text-[#94A3B8] mt-1 whitespace-nowrap truncate leading-none">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
