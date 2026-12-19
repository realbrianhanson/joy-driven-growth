import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Stars, StarInput } from "@/components/shared/Stars";
import { examples, Portrait } from "./ExampleWall";
import { cn } from "@/lib/utils";

const stages = [
  {
    label: "Collect",
    title: "Ask with one link.",
    description:
      "Send your link by email or text, or put a QR code on your counter. Your client can write, speak, or record a video without creating an account.",
  },
  {
    label: "Review",
    title: "Decide what to share.",
    description:
      "Read the original, check how your client wants to be credited, and approve the story. It stays in your inbox until you add it to a public page or widget.",
  },
  {
    label: "Showcase",
    title: "Give the story a home.",
    description:
      "Add the quote to your website with a snippet of code or share a link to a page of testimonials. You can change the selection any time.",
  },
];
export function Walkthrough({ signedIn }: { signedIn: boolean }) {
  const [step, setStep] = useState(0);
  const [rating, setRating] = useState(5);
  const [words, setWords] = useState(examples[0].quote);
  const [dark, setDark] = useState(false);
  const [approved, setApproved] = useState(false);

  const reset = () => {
    setWords(examples[0].quote);
    setRating(5);
    setDark(false);
    setApproved(false);

    setStep(0);
  };
  return (
    <section id="how-it-works" className="tour-block">
      <div className="home-width tour-grid">
        <div>
          <p className="home-kicker">How it works</p>
          <h2>
            From one link to <em>your website.</em>
          </h2>
          <div className="tour-steps">
            {stages.map((stage, i) => (
              <div key={stage.label} className={cn("tour-step", step === i && "active-step")}>
                <button
                  aria-expanded={step === i}
                  aria-controls={`stage-${i}`}
                  type="button"
                  disabled={i === 1 && !words.trim()}
                  onClick={() => setStep(i)}
                >
                  <span>{i + 1}</span>
                  {stage.title}
                  {step > i && <CheckCircle2 className="ml-auto h-5 w-5 text-success" />}
                </button>
                <p id={`stage-${i}`} hidden={step !== i}>
                  {stage.description}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div id="demo" className="demo">
          <div className="flex items-center justify-between gap-3 pb-5">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <span className="size-2 rounded-full bg-success" />
              Interactive demo
            </span>
            <button
              onClick={reset}
              type="button"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm underline-offset-4 hover:underline"
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
          <div className={cn("demo-window", step === 2 && dark && "dark-sample")}>
            <div className="mb-3 flex items-center gap-2 text-sm opacity-80" aria-live="polite">
              {step === 0 ? "Client view" : step === 1 ? "Your inbox" : "Website preview"} · {step + 1} of 3
            </div>
            {step === 2 && !approved ? (
              <div className="py-6">
                <h3 className="mb-3 text-xl">Your preview starts with an approved story.</h3>
                <p className="mb-6 text-sm">Try the sample in your demo inbox, or write one of your own.</p>
                <Button className="w-full" onClick={() => setStep(words.trim() ? 1 : 0)}>
                  {words.trim() ? "Review the sample" : "Write a sample"} <ArrowRight />
                </Button>
              </div>
            ) : step === 0 ? (
              <>
                <h3 className="mb-3 text-xl">How did we help?</h3>
                <StarInput
                  value={rating}
                  label="Example star rating"
                  onChange={(value) => {
                    setRating(value);
                    setApproved(false);
                  }}
                  className="mb-3 justify-start [&_svg]:size-6"
                />
                <textarea
                  value={words}
                  onChange={(e) => {
                    setWords(e.target.value);
                    setApproved(false);
                  }}
                  maxLength={250}
                  rows={4}
                  aria-label="Example testimonial"
                  className="mb-4 block w-full resize-y rounded-xl border border-input bg-background p-3 text-base"
                />
                <Button className="w-full" onClick={() => setStep(1)} disabled={!words.trim()}>
                  Send to demo inbox <ArrowRight />
                </Button>
              </>
            ) : (
              <>
                <Stars size="lg" rating={rating} />
                <blockquote className="my-3 break-words text-lg font-medium leading-snug">
                  “{words.trim()}”
                </blockquote>
                <div className="my-4 flex items-center gap-2.5 text-sm">
                  <Portrait index={0} className="size-10 rounded-full" />
                  <span>
                    <strong className="block">{examples[0].name}</strong>
                    {examples[0].role}
                  </span>
                </div>
                {step === 1 ? (
                  <>
                    <p className="mb-4 inline-flex items-center gap-2 text-sm text-success">
                      <ShieldCheck size={18} />
                      Sample permission recorded
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => setStep(0)}>
                        Edit
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={() => {
                          setApproved(true);
                          setStep(2);
                        }}
                      >
                        <Check /> Approve & preview
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-wrap gap-2 border-t border-current/20 pt-4">
                    {[false, true].map((value) => (
                      <button
                        key={String(value)}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1 rounded-full border border-current/40 text-sm"
                        aria-pressed={dark === value}
                        onClick={() => setDark(value)}
                      >
                        {dark === value && <Check size={15} />}
                        {value ? "Dark" : "Light"}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
          <p className="mt-4 text-center text-[.81rem] text-muted-foreground">
            Fictional example. Nothing is saved or published.
          </p>
          {step === 2 && approved && (
            <Link
              className="mx-auto mt-5 flex w-fit items-center gap-2 font-semibold hover:underline"
              to={signedIn ? "/dashboard/forms" : "/signup"}
            >
              Create your own form <ArrowRight size={17} />
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
