import { useEffect, useState } from "react";
import { Calculator, ShieldCheck, Sun, Zap, Home, Camera, ArrowRight } from "lucide-react";
import { openEnergyCalculator } from "@/components/EnergyCalculatorDialog";
import heroSmartHome from "@/assets/hero-smart-home.jpg";
import { trackConversion } from "@/lib/tracking";
import LetterStagger from "@/components/LetterStagger";
import HeroSnowfall from "@/components/HeroSnowfall";

interface HeroProps {
  onApply: () => void;
}

const Typewriter = ({ words }: { words: string[] }) => {
  const [index, setIndex] = useState(0);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = words[index];
    if (!deleting && text === current) {
      const t = setTimeout(() => setDeleting(true), 1400);
      return () => clearTimeout(t);
    }
    if (deleting && text === "") {
      setDeleting(false);
      setIndex((i) => (i + 1) % words.length);
      return;
    }
    const t = setTimeout(() => {
      setText((prev) =>
        deleting ? current.slice(0, prev.length - 1) : current.slice(0, prev.length + 1)
      );
    }, deleting ? 40 : 75);
    return () => clearTimeout(t);
  }, [text, deleting, index, words]);

  return <span>{text || "\u00A0"}</span>;
};

const Hero = ({ onApply }: HeroProps) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <section
      id="hero"
      className="relative min-h-[100vh] flex items-center overflow-hidden bg-secondary"
    >
      {/* Static background - no scroll parallax (was conflicting with Lenis and causing glitching) */}
      <div className="absolute inset-0">
        <img
          src={heroSmartHome}
          alt="Modern smart home with rooftop solar at golden hour"
          width={1920}
          height={1080}
          decoding="async"
          loading="eager"
          {...({ fetchpriority: "high" } as any)}
          className="absolute inset-0 w-full h-full object-cover"
        />

        <div className="absolute inset-0 bg-secondary/45" />
      </div>

      {/* Cold Christmas Snow confined to Home Hero, piling softly along the bottom edge */}
      <HeroSnowfall maxPileHeight={26} flakeCount={42} zIndexClass="z-[15]" />

      {/* Main content */}
      <div className="relative z-20 section-container w-full pt-24 pb-24 sm:pt-28 sm:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          {/* Left - copy */}
          <div className="lg:col-span-7 space-y-5 sm:space-y-7">
            <p
              className={`text-xs sm:text-sm font-semibold text-accent uppercase tracking-widest ${mounted ? "animate-fade-up" : "opacity-0"}`}
              style={{ animationDelay: "0.1s" }}
            >
              Trusted by 100+ Nigerian homes & businesses
            </p>

            <h1
              className={`font-display font-bold text-primary-foreground leading-[1.05] tracking-[-0.02em] no-clip ${mounted ? "" : "opacity-0"}`}
            >
              <span className="block text-[1.85rem] xs:text-[2.1rem] sm:text-[2.75rem] md:text-5xl lg:text-[3.75rem] xl:text-[4.5rem]">
                <LetterStagger as="span" text="Powering Nigerian" delayMs={250} />
              </span>
              <span className="block mt-1 sm:mt-2 text-[1.85rem] xs:text-[2.1rem] sm:text-[2.75rem] md:text-5xl lg:text-[3.75rem] xl:text-[4.5rem]">
                <LetterStagger as="span" text="homes with" delayMs={500} />
              </span>
              <span className="block mt-2 sm:mt-3 text-[1.85rem] xs:text-[2.1rem] sm:text-[2.75rem] md:text-5xl lg:text-[3.75rem] xl:text-[4.5rem] min-h-[1.15em]">
                <span className="relative inline-block align-baseline">
                  <span className="text-accent">
                    <Typewriter
                      words={[
                        "solar energy.",
                        "smart automation.",
                        "smart locks.",
                        "smart lighting.",
                        "security cameras.",
                        "intelligent living.",
                      ]}
                    />
                  </span>
                  <span
                    aria-hidden
                    className="ml-1 inline-block w-[3px] sm:w-1 h-[0.85em] bg-accent rounded-sm animate-caret-blink align-middle"
                  />
                </span>
              </span>
            </h1>

            <p
              className={`text-base sm:text-lg lg:text-xl text-primary-foreground/90 max-w-xl 2xl:max-w-2xl leading-relaxed ${mounted ? "animate-fade-up" : "opacity-0"}`}
              style={{ animationDelay: "0.4s" }}
            >
              Solar, automation, and security in one seamless system.
            </p>

            <div
              className={`flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-2 ${mounted ? "animate-fade-up" : "opacity-0"}`}
              style={{ animationDelay: "0.55s" }}
            >
              <button
                onClick={onApply}
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent hover:bg-accent/90 backdrop-blur-xl border border-accent/60 border-t-white/50 px-4 sm:px-8 py-2.5 sm:py-3.5 text-xs sm:text-sm font-semibold text-accent-foreground hover:brightness-110 ios-press shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.4),0_8px_24px_rgba(245,158,11,0.35)] transition-all"
              >
                Get My Personalized Quote
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </button>
              <button
                type="button"
                onClick={() => { trackConversion("energy_calculator_open", { source: "hero" }); openEnergyCalculator(); }}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 border-t-white/40 bg-white/[0.08] hover:bg-white/[0.16] backdrop-blur-2xl backdrop-saturate-150 px-4 sm:px-8 py-2.5 sm:py-3.5 text-xs sm:text-sm font-medium text-white hover:border-white/40 transition-all shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.3),0_8px_24px_rgba(0,0,0,0.3)] ios-press"
              >
                <Calculator size={14} />
                Energy Calculator
              </button>
            </div>

            {/* Mini stat strip */}
            <div
              className={`flex flex-wrap items-center gap-x-8 gap-y-3 pt-6 ${mounted ? "animate-fade-up" : "opacity-0"}`}
              style={{ animationDelay: "0.7s" }}
            >
              {[
                { v: "250+", l: "Installations" },
                { v: "24/7", l: "Monitoring" },
                { v: "2yrs", l: "Warranty" },
              ].map((s) => (
                <div key={s.l} className="flex items-baseline gap-2">
                  <span className="text-xl font-display font-bold text-primary-foreground">{s.v}</span>
                  <span className="text-[11px] uppercase tracking-wider text-primary-foreground/80">{s.l}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right - floating liquid glass cards (hidden on small) */}
          <div className="lg:col-span-5 relative hidden lg:block h-[520px] 2xl:h-[560px] max-w-lg ml-auto w-full">
            {/* Card 1 - Solar */}
            <div
              className={`absolute top-0 right-0 w-64 rounded-2xl bg-white/[0.08] backdrop-blur-2xl backdrop-saturate-150 border border-white/20 border-t-white/40 p-5 shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.35),0_16px_36px_rgba(0,0,0,0.4)] ${mounted ? "animate-scale-in" : "opacity-0"}`}
              style={{ animationDelay: "0.5s" }}
            >
              <div className="flex items-center gap-3 mb-3">
                <Sun className="text-accent shrink-0" size={24} />
                <div>
                  <p className="text-xs text-white/70 uppercase tracking-wider">Solar Output</p>
                  <p className="text-lg font-display font-bold text-white">5.2 kWp</p>
                </div>
              </div>
              <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-accent rounded-full shadow-[0_0_8px_rgba(245,158,11,0.6)]" style={{ width: "78%" }} />
              </div>
              <p className="text-xs text-white/70 mt-2">Generating now · Sunny</p>
            </div>

            {/* Card 2 - Smart Home */}
            <div
              className={`absolute top-44 left-0 w-72 rounded-2xl bg-white/[0.08] backdrop-blur-2xl backdrop-saturate-150 border border-white/20 border-t-white/40 p-5 shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.35),0_16px_36px_rgba(0,0,0,0.4)] ${mounted ? "animate-scale-in" : "opacity-0"}`}
              style={{ animationDelay: "0.7s" }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Home className="text-white" size={18} />
                  <p className="text-sm font-semibold text-white">Smart Home</p>
                </div>
                <span className="text-[11px] text-emerald-300 font-semibold tracking-wider uppercase">Online</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { icon: Sun, label: "Lights" },
                  { icon: Camera, label: "Cameras" },
                  { icon: Zap, label: "Power" },
                ].map((item, i) => (
                  <div key={i} className="rounded-xl bg-white/10 backdrop-blur-md p-3 text-center border border-white/10">
                    <item.icon size={16} className="mx-auto text-accent mb-1" />
                    <p className="text-[10px] text-white/90">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 3 - Savings */}
            <div
              className={`absolute bottom-0 right-8 w-60 rounded-2xl bg-white/[0.08] backdrop-blur-2xl backdrop-saturate-150 border border-accent/40 border-t-accent/60 p-5 shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.35),0_16px_36px_rgba(0,0,0,0.4)] ${mounted ? "animate-scale-in" : "opacity-0"}`}
              style={{ animationDelay: "0.9s", animationDuration: "7s" }}
            >
              <p className="text-xs text-white/70 uppercase tracking-wider mb-1">Monthly Savings</p>
              <p className="text-3xl font-display font-bold text-white">₦185k</p>
              <div className="flex items-center gap-1 mt-2 text-emerald-300 text-xs">
                <TrendingUpIcon />
                <span>vs generator fuel</span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
};

const TrendingUpIcon = () => (
  <svg className="text-white" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
    <polyline points="16 7 22 7 22 13" />
  </svg>
);

export default Hero;
