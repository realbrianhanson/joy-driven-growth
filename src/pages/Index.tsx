import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CirclePlay,
  Menu,
  X,
  Mic,
  Clapperboard,
  MessageSquareText,
  ScanLine,
  Image,
  LayoutPanelTop,
  ChartNoAxesCombined,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useAuth } from "@/hooks/use-auth";
import { Logo } from "@/components/shared/Logo";
import { ExampleWall } from "@/components/landing/ExampleWall";
import { Walkthrough } from "@/components/landing/Walkthrough";
import { PLANS } from "@/lib/billing-plans";
import { SALES_EMAIL } from "@/lib/config";
import "./home.css";

const navItems = [
  ["How it works", "#how-it-works"],
  ["Features", "#features"],
  ["Pricing", "#pricing"],
  ["FAQ", "#questions"],
];

function Navigation({ signedIn }: { signedIn: boolean }) {
  const [menu, setMenu] = useState(false);
  const items = navItems.map(([label, href]) => (
    <a key={href} href={href} onClick={() => setMenu(false)}>
      {label}
    </a>
  ));
  return (
    <header
      className="home-header"
      onKeyDown={(e) => {
        if (e.key === "Escape") setMenu(false);
      }}
    >
      <div className="home-width">
        <Link to="/" aria-label="Happy Client home" className="flex">
          <Logo />
        </Link>
        <nav aria-label="Page sections" className="wide-menu">
          {items}
        </nav>
        <div className="flex items-center gap-2 md:gap-6">
          {!signedIn && (
            <Link className="hidden text-[.93rem] font-medium hover:underline sm:block" to="/login">
              Sign in
            </Link>
          )}
          <Button asChild className="rounded-full px-4 font-semibold sm:h-11 sm:px-6">
            <Link to={signedIn ? "/dashboard" : "/signup"}>
              {signedIn ? "Dashboard" : "Start free"} <ArrowRight className="hidden sm:block" />
            </Link>
          </Button>
          <button
            className="mobile-toggle"
            onClick={() => setMenu(!menu)}
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="small-nav"
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {menu && (
        <nav id="small-nav" className="small-menu" aria-label="Mobile navigation">
          {items}
          {!signedIn && <Link to="/login">Sign in</Link>}
        </nav>
      )}
    </header>
  );
}

const features = [
  [
    ScanLine,
    "A link or a QR code",
    "Share a personal invitation or print a sign for your front desk. Start with questions written for your type of business.",
  ],
  [
    Mic,
    "Guided interviews",
    "Give clients a starting point. An AI interviewer asks follow-up questions, then the client reviews the draft in their own time.",
  ],
  [
    ShieldCheck,
    "Permission you can check",
    "See when someone gave permission and how they want their name displayed. Keep the original words alongside drafts.",
  ],
  [
    LayoutPanelTop,
    "A page in your colors",
    "Build a page of client stories or embed a single quote, a grid, or a carousel on the site you already have.",
  ],
  [
    Image,
    "Ready-to-share graphics",
    "Choose an exact quote, customize the design, and download an image. You can also draft posts, emails, and case studies.",
  ],
  [
    ChartNoAxesCombined,
    "Sales you can trace back",
    "Ask new buyers which story helped them decide. Log each sale against that testimonial and compare results over time.",
  ],
] as const;
const faqs = [
  [
    "Does my client have to sign up?",
    "No. They open the link on a phone or computer. They can respond right in their browser with the formats you enable.",
  ],
  [
    "Can clients record video on their phones?",
    "Yes. They can record with their camera or upload a video they already have. Voice and written responses are also available.",
  ],
  [
    "Who decides what goes public?",
    "Your client chooses how to be credited and gives permission. You review each response and choose which approved stories go on a public page or website widget.",
  ],
  [
    "Can I use testimonials I already have?",
    "Yes. Add one at a time or import a CSV file. Record permission before sharing. You can export your testimonials to a spreadsheet, too.",
  ],
  [
    "Do I need to change my website?",
    "You can share a hosted page without touching your website. To show quotes on your site, paste the widget snippet anywhere your site builder accepts custom code.",
  ],
  [
    "How does sales tracking work?",
    "When a buyer tells you that a particular testimonial helped them decide, open that testimonial and log the sale. Happy Client totals the sales you enter.",
  ],
];

function Plans({ signedIn }: { signedIn: boolean }) {
  return (
    <section id="pricing" className="home-plans">
      <div className="home-width">
        <p className="home-kicker">Pricing</p>
        <h2>
          Start with <em>25 free testimonials.</em>
        </h2>
        <div className="plan-list">
          {(["free", "starter", "pro", "scale"] as const).map((id) => {
            const plan = PLANS[id];
            const enabled = plan.priceId && !plan.priceId.startsWith("price_REPLACE_ME");
            return (
              <article key={id} className={id === "free" ? "free-plan" : ""}>
                <h3>{plan.name}</h3>
                <div className="my-5 flex items-baseline gap-2">
                  <strong>{plan.price}</strong> <span className="text-sm">{plan.period}</span>
                </div>
                <ul className="mb-8 flex-1 space-y-3">
                  {plan.features.map((item) => (
                    <li className="flex items-start gap-2 text-sm" key={item}>
                      <Check size={16} className="mt-0.5 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
                {id === "free" || enabled ? (
                  <Button asChild variant={id === "free" ? "secondary" : "outline"} className="rounded-full">
                    <Link
                      to={
                        signedIn
                          ? id === "free"
                            ? "/dashboard"
                            : "/dashboard/settings/billing"
                          : id === "free"
                            ? "/signup"
                            : "/signup?redirect=/dashboard/settings/billing"
                      }
                    >
                      {id === "free"
                        ? signedIn
                          ? "Open dashboard"
                          : "Start free"
                        : signedIn
                          ? "View upgrade"
                          : "Start on Free"}{" "}
                      <ArrowRight />
                    </Link>
                  </Button>
                ) : SALES_EMAIL ? (
                  <Button asChild variant="outline" className="rounded-full">
                    <a href={`mailto:${SALES_EMAIL}?subject=Happy%20Client%20${id}%20plan`}>
                      Ask about {plan.name}
                      <ArrowUpRight />
                    </a>
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">Coming soon</p>
                )}
              </article>
            );
          })}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          No credit card needed. Your account starts on the free plan.
        </p>
      </div>
    </section>
  );
}

export default function Index() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const signedIn = !!user;
  useEffect(() => {
    document.title = "Happy Client | Collect and share client testimonials";
    if (window.location.hash) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target) requestAnimationFrame(() => target.scrollIntoView());
    }
  }, []);
  useEffect(() => {
    if (!user) return;
    try {
      const intent = sessionStorage.getItem("hc-auth-intent");
      sessionStorage.removeItem("hc-auth-intent");
      if (intent === "recovery") navigate("/login?mode=recovery", { replace: true });
      else if (intent === "dashboard") navigate("/dashboard", { replace: true });
    } catch {
      /* A blocked storage API does not prevent navigation. */
    }
  }, [user, navigate]);

  const action = (
    <Button asChild size="lg" className="home-action">
      <Link to={signedIn ? "/dashboard" : "/signup"}>
        {signedIn ? "Open dashboard" : "Get started free"}
        <ArrowRight />
      </Link>
    </Button>
  );

  return (
    <div className="home">
      <Navigation signedIn={signedIn} />
      <main>
        <section className="home-hero">
          <div className="home-width hero-grid">
            <div className="hero-message">
              <h1>
                Your clients
                <br />
                <em>
                  say it best.
                  <svg aria-hidden="true" viewBox="0 0 360 24" preserveAspectRatio="none">
                    <path d="M5 19C96 1 251 -1 355 15C240 7 118 9 5 22Z" fill="#ffc144" />
                  </svg>
                </em>
              </h1>
              <p>
                Collect video, voice, and written testimonials with one link. Share the stories that help your next
                client choose you.
              </p>
              <div className="hero-actions">
                {action}
                <a className="try-demo" href="#demo">
                  <CirclePlay size={22} strokeWidth={1.7} />
                  Try the demo
                </a>
              </div>
              {!signedIn && (
                <span className="hero-note">
                  25 testimonials free <span aria-hidden="true">·</span> No credit card needed
                </span>
              )}
            </div>
            <ExampleWall />
          </div>
        </section>
        <div className="format-band">
          <div className="home-width">
            <p>
              One link. <em>Three ways to reply.</em>
            </p>
            <ul>
              <li>
                <Clapperboard />
                Video
              </li>
              <li>
                <Mic />
                Voice
              </li>
              <li>
                <MessageSquareText />
                Written
              </li>
            </ul>
          </div>
        </div>
        <Walkthrough signedIn={signedIn} />
        <section className="home-features home-width" id="features">
          <p className="home-kicker">Features</p>
          <h2>
            Make more of <em>every story.</em>
          </h2>
          <div>
            {features.map(([Icon, title, body]) => (
              <article key={title}>
                <Icon size={27} strokeWidth={1.65} />
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <Plans signedIn={signedIn} />
        <section className="home-width home-faq" id="questions">
          <div>
            <p className="home-kicker">FAQ</p>
            <h2>
              Good <em>questions.</em>
            </h2>
          </div>
          <Accordion type="single" collapsible>
            {faqs.map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="gap-4 py-6 text-left text-[1.06rem] font-semibold hover:no-underline">
                  {q}
                </AccordionTrigger>
                <AccordionContent className="pb-6 text-base leading-relaxed text-muted-foreground">
                  {a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
        <section className="last-invite">
          <h2>
            Who will you <em>ask first?</em>
          </h2>
          {action}
        </section>
      </main>
      <footer className="home-width">
        <Link to="/" aria-label="Back to Happy Client" onClick={() => window.scrollTo(0, 0)}>
          <Logo size="sm" />
        </Link>
        <nav aria-label="Footer">
          <a href="#pricing">Pricing</a>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to={signedIn ? "/dashboard" : "/login"}>{signedIn ? "Dashboard" : "Sign in"}</Link>
        </nav>
        <span>© {new Date().getFullYear()} Happy Client</span>
      </footer>
    </div>
  );
}
