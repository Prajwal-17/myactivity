import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  ListChecks,
  LoaderCircle,
} from "lucide-react";
import { useState, type FormEvent } from "react";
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
  const { login, demo } = useStore();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password, register);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="auth-page min-h-[100dvh] grid grid-cols-[1fr_1fr] max-[760px]:grid-cols-[1fr]">
      <div className="auth-left p-[42px_55px_25px] flex flex-col min-w-0 max-[1050px]:pl-[35px] max-[1050px]:pr-[35px] max-[760px]:min-h-[100dvh] max-[760px]:p-[30px_28px_25px]">
        <Logo />
        <main className="auth-form-wrap w-full max-w-[350px] m-[auto] p-[65px_0] max-[760px]:p-[55px_0] max-[760px]:max-w-[360px]">
          <div className="auth-heading [&_h1]:text-[30px] [&_h1]:leading-[1.25] [&_h1]:font-[620] [&_h1]:tracking-[-0.8px] [&_h1]:max-w-[14ch] [&_p]:text-[13px] [&_p]:leading-[1.9] [&_p]:text-muted-foreground [&_p]:mt-[16px] [&_p]:max-w-[38ch] max-[760px]:[&_h1]:text-[31px] max-[760px]:[&_p]:text-[14px]">
            <h1>{register ? "Create account" : "Sign in"}</h1>
          </div>
          <form
            onSubmit={submit}
            className="auth-form flex flex-col gap-[22px] mt-[34px] [&_[data-slot=label]]:flex [&_[data-slot=label]]:flex-col [&_[data-slot=label]]:gap-[10px] [&_[data-slot=label]]:[align-items:stretch] [&_input]:h-[44px] [&_input]:bg-[var(--card)] [&_input]:border-[color:var(--border)] [&_>_[data-slot=button]]:h-[42px] [&_>_[data-slot=button]]:mt-[3px] [&_>_[data-slot=button]]:relative [&_>_[data-slot=button]_>_svg:last-child:not(.spin)]:absolute [&_>_[data-slot=button]_>_svg:last-child:not(.spin)]:right-[14px] max-[760px]:[&_[data-slot=label]]:text-[13px] max-[760px]:[&_input]:h-[45px] max-[760px]:[&_>_[data-slot=button]]:h-[44px]"
          >
            <Label>
              Email
              <Input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Label>
            <Label>
              Password
              <span className="password-field relative [&_input]:pr-[42px] [&_[data-slot=button]]:absolute [&_[data-slot=button]]:right-[7px] [&_[data-slot=button]]:top-[8px] [&_[data-slot=button]]:w-[28px] [&_[data-slot=button]]:h-[28px] [&_[data-slot=button]]:p-[0] [&_[data-slot=button]]:text-muted-foreground">
                <Input
                  type={visible ? "text" : "password"}
                  autoComplete={register ? "new-password" : "current-password"}
                  minLength={10}
                  maxLength={128}
                  placeholder={
                    register ? "At least 10 characters" : "Your password"
                  }
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => setVisible(!visible)}
                  aria-label={visible ? "Hide password" : "Show password"}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </Button>
              </span>
            </Label>
            {error && (
              <p
                className="form-error text-[color:var(--destructive-foreground)] text-[12px] leading-[1.7]"
                role="alert"
              >
                {error}
              </p>
            )}
            <Button disabled={loading} type="submit">
              {loading ? (
                <LoaderCircle
                  className="spin [animation:spin_1s_linear_infinite]"
                  size={17}
                />
              ) : null}
              {register ? "Create account" : "Sign in"}
              {!loading && <ArrowRight size={16} />}
            </Button>
          </form>
          <p className="auth-switch text-[12px] text-muted-foreground [text-align:center] mt-[24px] [&_[data-slot=button]]:text-[color:var(--primary-text)] [&_[data-slot=button]]:text-[12px] [&_[data-slot=button]]:h-[auto] [&_[data-slot=button]]:p-[0_0_0_3px] [&_[data-slot=button]]:bg-[transparent] [&_[data-slot=button]:hover]:[text-decoration:underline] [&_[data-slot=button]:hover]:[text-underline-offset:3px]">
            {register ? "Already have an account?" : "New to Thread?"}{" "}
            <Button
              variant="ghost"
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register ? "Sign in" : "Create an account"}
            </Button>
          </p>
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
