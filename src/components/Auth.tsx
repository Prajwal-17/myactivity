import { authClient } from "@/lib/auth-client";
import { ArrowRight, Check, ListChecks, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useStore } from "../store";
import { Button } from "./ui/button";
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`brand inline-flex items-center gap-[11px] text-[29px] font-[680] tracking-[-1px] text-foreground ${small ? "brand-small text-[24px] gap-[10px] [&_.brand-mark]:w-[27px] [&_.brand-mark]:h-[27px] [&_.brand-mark]:rounded-[8px] [&_.brand-mark]:pl-[7px] [&_.brand-mark]:gap-[3px] [&_.brand-mark_i]:w-[14px] [&_.brand-mark_i:nth-child(2)]:w-[10px] [&_.brand-mark_i:nth-child(3)]:w-[7px]" : ""}`}
    >
      <span className="brand-mark w-[31px] h-[31px] flex flex-col gap-[4px] justify-center bg-primary rounded-[9px] pl-[8px] [transform:rotate(-3deg)] [&_i]:block [&_i]:h-[2.5px] [&_i]:bg-[var(--primary-foreground)] [&_i]:rounded-[3px] [&_i]:w-[16px] [&_i:nth-child(2)]:w-[12px] [&_i:nth-child(3)]:w-[8px]">
        <i />
        <i />
        <i />
      </span>
      <span>
        thread
        <span className="brand-period text-[color:var(--primary-text)]">.</span>
      </span>
    </span>
  );
}
export function Auth() {
  const { demo } = useStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function signIn() {
    setLoading(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
        errorCallbackURL: "/?error=google",
      });
      if (result.error) {
        setError("Google sign-in is unavailable. Please try again.");
        setLoading(false);
      }
    } catch {
      setError("Could not connect. Please try again.");
      setLoading(false);
    }
  }
  return (
    <div className="auth-page min-h-[100dvh] grid grid-cols-[1fr_1fr] max-[760px]:grid-cols-[1fr]">
      <div className="auth-left p-[42px_55px_25px] flex flex-col min-w-0 max-[1050px]:pl-[35px] max-[1050px]:pr-[35px] max-[760px]:min-h-[100dvh] max-[760px]:p-[30px_28px_25px]">
        <Logo />
        <main className="auth-form-wrap w-full max-w-[350px] m-[auto] p-[65px_0] max-[760px]:p-[55px_0] max-[760px]:max-w-[360px]">
          <div className="auth-heading [&_h1]:text-[30px] [&_h1]:leading-[1.25] [&_h1]:font-[620] [&_h1]:tracking-[-0.8px] [&_h1]:max-w-[14ch] [&_p]:text-[13px] [&_p]:leading-[1.9] [&_p]:text-muted-foreground [&_p]:mt-[16px] [&_p]:max-w-[38ch] max-[760px]:[&_h1]:text-[31px] max-[760px]:[&_p]:text-[14px]">
            <h1>Sign in</h1>
          </div>
          <div className="mt-[34px]">
            <Button className="w-full h-[44px] text-[13px]" disabled={loading} onClick={() => void signIn()}>
              {loading ? <LoaderCircle className="spin [animation:spin_1s_linear_infinite]" size={17} /> : null}
              Continue with Google <ArrowRight size={16} />
            </Button>
            {(error || (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("error"))) && (
              <p className="form-error text-[color:var(--destructive-foreground)] text-[12px] leading-[1.7] mt-[14px]" role="alert">
                {error || "Could not sign in. Use the Google account linked to this workspace."}
              </p>
            )}
          </div>
          <div className="auth-divider flex items-center gap-[14px] mt-[34px] text-[color:var(--subtle-foreground)] text-[11px] whitespace-nowrap [&:before]:[content:''] [&:before]:h-[1px] [&:before]:bg-[var(--border)] [&:before]:flex-1 [&:after]:[content:''] [&:after]:h-[1px] [&:after]:bg-[var(--border)] [&:after]:flex-1">
            <span>or take a look around</span>
          </div>
          <Button
            variant="secondary"
            className="demo-button w-full h-[41px] mt-[20px] text-[13px] bg-[var(--card)] [border:1px_solid_var(--border)] [&_svg]:ml-[7px]"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              setError("");
              try {
                await demo();
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : "Unable to open demo.",
                );
              } finally {
                setLoading(false);
              }
            }}
          >
            Explore the demo <ArrowRight size={16} />
          </Button>
          <p className="demo-note [text-align:center] text-[11px] text-[color:var(--subtle-foreground)] mt-[12px]">
            Sample tasks. No account needed.
          </p>
        </main>
      </div>
      <aside className="auth-right bg-[var(--sidebar)] [border-left:1px_solid_var(--sidebar-border)] flex flex-col justify-center relative p-[70px_60px] max-[1050px]:p-[60px_35px] max-[760px]:hidden">
        <div className="auth-preview max-w-[425px] w-full m-[auto] [&_>_p]:text-[14px] [&_>_p]:leading-[1.9] [&_>_p]:text-muted-foreground [&_>_p]:mt-[20px]">
          <div className="preview-heading flex items-center gap-[15px] text-[32px] tracking-[-1px] font-[550] max-[1050px]:text-[27px]">
            <ListChecks
              className="preview-symbol text-[color:var(--primary-text)]"
              size={35}
              strokeWidth={1.4}
            />
            <span>Your tasks, organized.</span>
          </div>
          <div className="preview-list bg-[var(--card)] rounded-[12px] p-[15px_22px] mt-[34px] [border:1px_solid_var(--border)] [&_>_div]:flex [&_>_div]:items-center [&_>_div]:gap-[11px] [&_>_div]:p-[20px_0] [&_>_div]:text-[12px] [&_>_div]:text-[color:var(--secondary-foreground)] [&_>_div]:relative [&_>_div]:[flex-wrap:wrap] [&_>_div_+_div]:[border-top:1px_solid_var(--border)] [&_s]:text-muted-foreground">
            <div>
              <span className="preview-check [border:1px_solid_var(--input)] w-[17px] h-[17px] rounded-[50%] grid [place-items:center] shrink-[0] [&.checked]:bg-primary [&.checked]:border-[color:var(--primary)] [&.checked]:text-primary-foreground checked">
                <Check size={13} />
              </span>
              <s>Review the pull request</s>
            </div>
            <div>
              <span className="preview-check [border:1px_solid_var(--input)] w-[17px] h-[17px] rounded-[50%] grid [place-items:center] shrink-[0] [&.checked]:bg-primary [&.checked]:border-[color:var(--primary)] [&.checked]:text-primary-foreground" />
              Plan the next release
              <span className="preview-project text-[10px] text-[color:var(--project-green)] ml-[28px] block w-full mt-[-4px] [&.violet]:text-[color:var(--project-violet)]">
                Personal
              </span>
            </div>
            <div>
              <span className="preview-check [border:1px_solid_var(--input)] w-[17px] h-[17px] rounded-[50%] grid [place-items:center] shrink-[0] [&.checked]:bg-primary [&.checked]:border-[color:var(--primary)] [&.checked]:text-primary-foreground" />
              Ship the first version
              <span className="preview-project text-[10px] text-[color:var(--project-green)] ml-[28px] block w-full mt-[-4px] [&.violet]:text-[color:var(--project-violet)] violet">
                Side project
              </span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
