import React, { useEffect, useState } from 'react';
import OnstoodWordmark from '../OnstoodWordmark';
import { BookOpen, BriefcaseBusiness } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { trackFunnelEvent } from '../../lib/analytics';
import { captureInviteCodeFromUrl, getStoredInviteCode } from '../../lib/referrals';
import authLibrary11am from '../../assets/auth-library-11am.jpg';


function OnstoodKnowledgeFlow() {
  const traces = [
    // Left book <-> chip
    "M78 132 H154 V108 H236 V126 H338",
    "M88 151 H136 V171 H222 V146 H338",
    "M104 112 H178 V88 H260 V108 H338",
    "M122 174 H198 V190 H284 V160 H338",
    "M154 126 V154 H244 V136 H338",

    // Chip <-> right book
    "M482 126 H574 V108 H656 V132 H748",
    "M482 146 H598 V171 H684 V151 H758",
    "M482 108 H548 V88 H630 V112 H742",
    "M482 160 H564 V190 H650 V174 H724",
    "M482 136 H586 V154 H674 V126 H710",

    // Small local chip interconnects
    "M338 112 H372 V86 H410",
    "M410 86 H448 V112 H482",
    "M338 174 H374 V198 H410",
    "M410 198 H446 V174 H482"
  ];

  return (
    <div className="onstood-knowledge-flow" aria-hidden="true">
      <svg className="knowledge-circuit-svg" viewBox="0 0 820 230" preserveAspectRatio="none">
        <defs>
          <filter id="onstoodGlow">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {traces.map((d, index) => (
          <g key={index}>
            <path className="circuit-base" d={d} />
            <path
              className={`circuit-pulse pulse-${index % 4}`}
              d={d}
              pathLength="100"
              style={{
                '--delay': `${index * -1.15}s`,
                '--duration': `${8.5 + (index % 5) * 1.35}s`
              }}
            />
          </g>
        ))}

        {[
          [154,108],[222,171],[260,88],[284,160],
          [574,108],[598,171],[630,88],[650,174],
          [372,86],[448,112],[374,198],[446,174]
        ].map(([cx, cy], index) => (
          <circle
            key={index}
            className={`circuit-node node-${index % 3}`}
            cx={cx}
            cy={cy}
            r="2.1"
          />
        ))}
      </svg>

      <div className="knowledge-label knowledge-label-left">Knowledge</div>
      <div className="knowledge-label knowledge-label-right">Resources</div>
      <div className="knowledge-label knowledge-label-center">AI-Powered</div>

      <div className="knowledge-book knowledge-book-left">
        <span className="book-cover" />
        <span className="book-pages" />
        <span className="book-spine" />
      </div>

      <div className="knowledge-chip" />

      <div className="knowledge-book knowledge-book-right">
        <span className="book-cover" />
        <span className="book-pages" />
        <span className="book-spine" />
      </div>
    </div>
  );
}


function CampusLeadBookPortal({ onJoin }) {
  return (
    <button
      type="button"
      className="campus-book-portal"
      onClick={onJoin}
      aria-label="Become the First Campus Lead at your university"
    >
      <span className="campus-book-aura" aria-hidden="true" />
      <span className="campus-book-stage" aria-hidden="true">
        <span className="campus-book-shadow" />
        <span className="campus-book">
          <span className="campus-book-back" />
          <span className="campus-book-pages campus-book-pages-left">
            <span className="campus-page-kicker">NEW</span>
            <strong>First Campus Lead</strong>
            <small>at your university</small>
          </span>
          <span className="campus-book-pages campus-book-pages-right">
            <span>This title stays permanently on your profile.</span>
            <small>Join OnStood · Read the instructions on your profile</small>
          </span>
          <span className="campus-book-front">
            <span className="campus-book-mark">OnStood.</span>
            <strong>Campus Lead</strong>
            <small>Open</small>
          </span>
        </span>
      </span>
      <span className="campus-book-cta">Click the book to join →</span>
    </button>
  );
}

export function Auth({ onReady }) {

  const [mode, setMode] = useState('login');
  const [exampleIndex, setExampleIndex] = useState(0);
  const examples = [
    {label:'Explain a topic',question:'What is opportunity cost?',answer:'Opportunity cost is the value of the best alternative you give up when making a choice. If you study instead of working, the wages you could have earned are one opportunity cost.'},
    {label:'Prepare for exams',question:'How can I revise effectively?',answer:'Use active recall: close your notes, answer a question from memory, then check your answer. Revisit difficult questions over several days.'},
    {label:'Summarize notes',question:'What is photosynthesis?',answer:'Plants use light energy, water and carbon dioxide to produce sugars and release oxygen. Chlorophyll absorbs light, and sugars store chemical energy.'}
  ];
  function openRegistration(){
    setMode('register'); setMessage('');
    trackFunnelEvent('register_click', {oncePerSession:true});
    requestAnimationFrame(()=>document.querySelector('.os-landing .auth-card')?.scrollIntoView({block:'start'}));
  }

  const [form, setForm] = useState({
    account_type: 'student',
    name: '',
    surname: '',
    email: '',
    password: '',
    confirm_password: '',
    university: '',
    degree: '',
    year: '',
    company_name: '',
    company_website: '',
    company_role: '',
    company_description: ''
  });

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const authBaseUrl =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? window.location.origin
      : 'https://onstood.com';

  const currentInviteCode = () => getStoredInviteCode();

  const buildAuthReturnUrl = (extraParams = {}) => {
    const url = new URL(`${authBaseUrl}/`);
    const invite = currentInviteCode();
    if (invite) url.searchParams.set('invite', invite);

    // Preserve a shared/deep link through OAuth and email-confirmation redirects.
    // The destination is kept as a relative same-origin path and restored in main.jsx.
    const currentPath = `${window.location.pathname || '/'}${window.location.search || ''}`;
    if (window.location.pathname && window.location.pathname !== '/') {
      url.searchParams.set('next', currentPath);
    }

    Object.entries(extraParams).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
    return url.toString();
  };

  const signupReturnUrl = buildAuthReturnUrl();

  const recoveryReturnUrl =
    `${authBaseUrl}/?onstood_recovery=1`;

  useEffect(() => {
    captureInviteCodeFromUrl();
    trackFunnelEvent('visit', { oncePerSession: true });
  }, []);


  function setField(key, value) {

    setForm(current => ({
      ...current,
      [key]: value
    }));

  }


  async function continueWithGoogle() {

    try {

      const { error } =
        await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo:
              buildAuthReturnUrl()
          }
        });


      if (error) {
        setMessage(error.message);
      }

    } catch (error) {

      setMessage(
        error?.message ||
        'Could not continue with Google.'
      );

    }

  }


  async function continueWithApple() {

    try {

      const { error } =
        await supabase.auth.signInWithOAuth({
          provider: 'apple',
          options: {
            redirectTo:
              buildAuthReturnUrl()
          }
        });


      if (error) {
        setMessage(error.message);
      }

    } catch (error) {

      setMessage(
        error?.message ||
        'Could not continue with Apple.'
      );

    }

  }


  async function submit(event) {

    event.preventDefault();

    setBusy(true);
    setMessage('');

    try {

      /* 
      =========================
         LOGIN
      ========================= 
      */

      if (mode === 'login') {

        const {
          data,
          error
        } = await supabase.auth.signInWithPassword({
          email: form.email,
          password: form.password
        });


        if (error) {

          setMessage(error.message);
          return;

        }


        onReady(data.session);
        return;

      }


      /* 
      =========================
         CREATE ACCOUNT
      ========================= 
      */

      if (form.password.length < 8) {
        setMessage(
          'Password must be at least 8 characters.'
        );
        return;
      }

      if (form.password !== form.confirm_password) {
        setMessage(
          'Passwords do not match.'
        );
        return;
      }

      const normalizedEmail =
        form.email.trim().toLowerCase();

      const signupMetadata = {
        account_type:
          form.account_type || 'student',
        name: form.name,
        surname: form.surname,
        university:
          form.account_type === 'student'
            ? form.university
            : '',
        degree:
          form.account_type === 'student'
            ? form.degree
            : '',
        year:
          form.account_type === 'student'
            ? form.year
            : '',
        company_name:
          form.account_type === 'employer'
            ? form.company_name
            : '',
        company_website:
          form.account_type === 'employer'
            ? form.company_website
            : '',
        company_role:
          form.account_type === 'employer'
            ? form.company_role
            : '',
        company_description:
          form.account_type === 'employer'
            ? form.company_description
            : '',
        onstood_invite_code:
          getStoredInviteCode() || ''
      };

      trackFunnelEvent('signup_submitted', { oncePerSession: true });

      /*
       * ONSTOOD registration rule:
       * - confirmed email -> stop and ask the user to sign in
       * - unconfirmed email -> replace the pending registration details/password
       *   and send a fresh confirmation email
       * - new email -> continue with the normal Supabase signUp flow below
       */
      const {
        data: pendingSignup,
        error: pendingSignupError
      } = await supabase.functions.invoke(
        'onstood-resend-confirmation',
        {
          body: {
            email: normalizedEmail,
            password: form.password,
            redirectTo: signupReturnUrl,
            metadata: signupMetadata
          }
        }
      );

      if (pendingSignupError) {
        setMessage(
          'Could not verify this registration right now. Please try again.'
        );
        return;
      }

      if (pendingSignup?.status === 'already_confirmed') {
        setMessage(
          'This email is already used for an account. Please sign in.'
        );
        return;
      }

      if (pendingSignup?.status === 'resent') {
        setMessage(
          'Your pending registration was updated. Check your email and use the newest confirmation link.'
        );
        return;
      }

      if (
        pendingSignup?.status ===
        'unconfirmed_updated_email_not_sent'
      ) {
        setMessage(
          pendingSignup.message ||
          'Your pending registration was updated, but the confirmation email could not be sent yet. Please try again shortly.'
        );
        return;
      }

      if (pendingSignup?.status !== 'not_found') {
        setMessage(
          pendingSignup?.error ||
          'Could not complete registration. Please try again.'
        );
        return;
      }

      const {
        data,
        error
      } = await supabase.auth.signUp({

        email: normalizedEmail,
        password: form.password,

        options: {

          emailRedirectTo:
            signupReturnUrl,

          data: signupMetadata

        }

      });


      if (error) {

        setMessage(error.message);
        return;

      }


      if (data.session) {

        onReady(data.session);

      } else {

        setMessage(
          'Check your email to verify your ONSTOOD account.'
        );

      }

    } finally {

      setBusy(false);

    }

  }


  	/* 
	=========================
    	 GOOGLE LOGIN
     	========================= 
	*/

  async function signInWithGoogle() {

    setBusy(true);
    setMessage('');

    const {
      error
    } = await supabase.auth.signInWithOAuth({

      provider: 'google',

      options: {

        redirectTo:
          buildAuthReturnUrl()

      }

    });


    if (error) {

      setMessage(error.message);
      setBusy(false);

    }

  }


     /* 
     =========================
     FORGOT PASSWORD
     ========================= 
     */

  async function forgotPassword() {

    if (!form.email) {

      setMessage(
        'Enter your email address first.'
      );

      return;

    }


    setBusy(true);
    setMessage('');

    const {
      error
    } =
      await supabase.auth.resetPasswordForEmail(
        form.email,
        {
          redirectTo:
            recoveryReturnUrl
        }
      );


    if (error) {

      setMessage(error.message);

    } else {

      setMessage(
        'If an ONSTOOD account exists for this email, a secure reset link has been sent. Check your inbox and spam folder.'
      );

    }


    setBusy(false);

  }


  if (mode === 'forgot') {

    return (
      <div className="auth-shell">
        <OnstoodAuthVisualStyles />

        <div className="auth-left">
          <div className="brand huge">
            <OnstoodWordmark /><span>.</span>
          </div>

          <h1>
            Recover your
            <br />
            account.
          </h1>

          <p>
            Enter the email address connected to your <OnstoodWordmark /> account.
            We will send you a secure link to create a new password.
          </p>

          <div className="auth-pills">
            <span>Secure</span>
            <span>Private</span>
            <span>Simple</span>
          </div>
        </div>

        <div className="auth-card">
          <div className="brand">
            <OnstoodWordmark /><span>.</span>
          </div>

          <h2 style={{ marginBottom: 6 }}>
            Forgot your password?
          </h2>

          <p className="muted">
            Enter your email and we will send you a password reset link.
          </p>

          <form
            onSubmit={async event => {
              event.preventDefault();
              await forgotPassword();
            }}
          >
            <input
              type="email"
              placeholder="Email address"
              value={form.email}
              onChange={event =>
                setField('email', event.target.value)
              }
              autoComplete="email"
              required
              autoFocus
            />

            {message && (
              <div className="message">
                {message}
              </div>
            )}

            <button
              type="submit"
              className="btn primary full"
              disabled={busy}
            >
              {busy
                ? 'Sending reset link…'
                : 'Send reset link'}
            </button>

            <button
              type="button"
              className="btn subtle full"
              onClick={() => {
                setMode('login');
                setMessage('');
              }}
              disabled={busy}
              style={{ marginTop: 10 }}
            >
              Back to sign in
            </button>
          </form>

          <small className="muted">
            For your privacy, <OnstoodWordmark /> does not display your old password.
          </small>
        </div>

      </div>
    );
  }


  return (

    <div className="auth-shell os-landing">
        <OnstoodAuthVisualStyles />

      {
      /* 
      =========================
          LEFT SIDE
      ========================= 
      */}

      <section className="os-hero">
        <div className="os-brand"><OnstoodWordmark /><span>.</span></div>
        <small className="os-kicker">YOUR AI-POWERED STUDENT WORKSPACE</small>
        <h1>Less searching.<br/>More learning.</h1>
        <p>Understand difficult topics, organize your study materials and connect with students. All in one place.</p>
        <button type="button" className="os-join" onClick={openRegistration}>Get started for free →</button>
        <small className="os-note">No payment required to register.</small>
        <div className="os-demo">
          <strong>Explore OnStood AI</strong>
          <div className="os-options">{examples.map((item,i)=><button type="button" key={item.label} aria-pressed={i===exampleIndex} onClick={()=>setExampleIndex(i)}>{item.label}</button>)}</div>
          <div className="os-answer" aria-live="polite"><strong>{examples[exampleIndex].question}</strong><p>{examples[exampleIndex].answer}</p></div>
          <small>Illustrative example, not a live AI response.</small>
          <button type="button" className="os-link" onClick={openRegistration}>Start studying with OnStood →</button>
        </div>
        <div className="os-features"><span>AI study tools</span><span>Personal library</span><span>Student network</span><span>Calendar & tasks</span></div>
        <button type="button" className="os-link" onClick={openRegistration}>Discover the Campus Lead program →</button>
      </section>
      <div className={`auth-card onstood-future-auth ${mode === 'register' ? 'auth-card-register' : 'auth-card-login'}`}>

        <div className="brand">
          <OnstoodWordmark /><span>.</span>
        </div>

        <p className="muted">
          Your next study session starts here.
        </p>


        {/* TABS */}

        <div className="tabs">

          <button
            type="button"
            className={
              mode === 'login'
                ? 'active'
                : ''
            }
            onClick={() => {

              setMode('login');
              setMessage('');

            }}
          >
            Sign in
          </button>


          <button
            type="button"
            className={
              mode === 'register'
                ? 'active'
                : ''
            }
            onClick={() => {

              setMode('register');
              setMessage('');
              trackFunnelEvent('register_click', { oncePerSession: true });

            }}
          >
            Join for free
          </button>

        </div>


        {/* FORM */}

        <form onSubmit={submit}>

          {/* REGISTER FIELDS */}

          {mode === 'register' && (

            <div className="grid2">

              <input
                aria-label="First name" autoComplete="given-name" placeholder="First name"
                value={form.name}
                onChange={e =>
                  setField(
                    'name',
                    e.target.value
                  )
                }
                required
              />


              <input
                aria-label="Last name" autoComplete="family-name" placeholder="Last name"
                value={form.surname}
                onChange={e =>
                  setField(
                    'surname',
                    e.target.value
                  )
                }
                required
              />

            </div>

          )}


          {mode === 'register' && form.account_type === 'employer' && (

            <div
              className="card"
              style={{
                padding: 10,
                marginBottom: 12
              }}
            >
              <small className="muted">
                Account type
              </small>

              <div
                className="tabs"
                style={{
                  marginTop: 8
                }}
              >
                <button
                  type="button"
                  className={
                    form.account_type === 'student'
                      ? 'active'
                      : ''
                  }
                  onClick={() =>
                    setField(
                      'account_type',
                      'student'
                    )
                  }
                >
                  Student
                </button>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Employer accounts are coming soon"
                  style={{
                    opacity: .52,
                    cursor: 'not-allowed'
                  }}
                >
                  Employer · Coming soon
                </button>
              </div>
            </div>

          )}


          <div className="onstood-social-auth-row">
            <button
              type="button"
              className="onstood-social-auth-btn onstood-google-auth-btn"
              onClick={continueWithGoogle}
              disabled={busy}
            >
              <svg
                className="google-official-g"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M21.6 12.227c0-.709-.064-1.391-.182-2.045H12v3.868h5.382a4.6 4.6 0 0 1-1.996 3.018v2.509h3.232c1.891-1.741 2.982-4.305 2.982-7.35Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.7 0 4.964-.895 6.618-2.423l-3.232-2.509c-.895.6-2.041.955-3.386.955-2.605 0-4.809-1.759-5.6-4.123H3.059v2.591A9.999 9.999 0 0 0 12 22Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.4 13.9A6.01 6.01 0 0 1 6.086 12c0-.659.114-1.3.314-1.9V7.509H3.059A9.999 9.999 0 0 0 2 12c0 1.614.386 3.141 1.059 4.491L6.4 13.9Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.977c1.468 0 2.786.505 3.823 1.495l2.868-2.868C16.959 2.991 14.695 2 12 2A9.999 9.999 0 0 0 3.059 7.509L6.4 10.1C7.191 7.736 9.395 5.977 12 5.977Z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              className="onstood-social-auth-btn onstood-apple-auth-btn"
              disabled
              aria-label="Continue with Apple — Coming soon"
              title="Coming soon"
            >
              <svg
                className="apple-official-mark"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="currentColor"
                  d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.79 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.53 4.1ZM12.03 7.25C11.88 5.02 13.69 3.18 15.77 3c.29 2.58-2.34 4.5-3.74 4.25Z"
                />
              </svg>
              <span className="onstood-social-auth-label">Continue with Apple</span>
              <span className="onstood-social-coming-soon">Soon</span>
            </button>
          </div>


          <div className="onstood-auth-divider">
            <span>or continue with email</span>
          </div>


          {/* EMAIL */}

          <input
            type="email"
            aria-label="Email address" autoComplete="email" placeholder="Email"
            value={form.email}
            onChange={e =>
              setField(
                'email',
                e.target.value
              )
            }
            required
          />


          {/* PASSWORD */}

          <input
            type="password"
            aria-label="Password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            placeholder={
              mode === 'register'
                ? 'Password · minimum 8 characters'
                : 'Password'
            }
            minLength={mode === 'register' ? 8 : 1}
            value={form.password}
            onChange={e =>
              setField(
                'password',
                e.target.value
              )
            }
            required
          />


          {mode === 'register' && (

            <input
              type="password"
              aria-label="Confirm password" autoComplete="new-password" placeholder="Confirm password"
              minLength="8"
              value={form.confirm_password}
              onChange={e =>
                setField(
                  'confirm_password',
                  e.target.value
                )
              }
              required
            />

          )}


          {/* EXTRA REGISTER DATA */}

          {mode === 'register' &&
            form.account_type === 'student' && (

            <details className="os-optional">
              <summary>University details (optional)</summary>
              <input
                name="university"
                placeholder="University"
                value={form.university}
                onChange={e =>
                  setField(
                    'university',
                    e.target.value
                  )
                }
              />


              <div className="grid2">

                <input
                  name="degree"
                  placeholder="Degree / field"
                  value={form.degree}
                  onChange={e =>
                    setField(
                      'degree',
                      e.target.value
                    )
                  }
                />


                <select
                  name="study-year"
                  value={form.year}
                  onChange={e =>
                    setField(
                      'year',
                      e.target.value
                    )
                  }
                >

                  <option value="">
                    Study year
                  </option>

                  {[
                    'I',
                    'II',
                    'III',
                    'IV',
                    'Master I',
                    'Master II',
                    'PhD'
                  ].map(year => (

                    <option
                      key={year}
                      value={year}
                    >
                      {year}
                    </option>

                  ))}

                </select>

              </div>

            </details>

          )}


          {mode === 'register' &&
            form.account_type === 'employer' && (

            <>

              <input
                name="company-name"
                placeholder="Company / organization name"
                value={form.company_name}
                onChange={e =>
                  setField(
                    'company_name',
                    e.target.value
                  )
                }
                required
              />

              <div className="grid2">

                <input
                  name="company-role"
                  placeholder="Your role"
                  value={form.company_role}
                  onChange={e =>
                    setField(
                      'company_role',
                      e.target.value
                    )
                  }
                />

                <input
                  name="company-website"
                  type="text"
                  placeholder="Company website · optional"
                  value={form.company_website}
                  onChange={e =>
                    setField(
                      'company_website',
                      e.target.value
                    )
                  }
                />

              </div>

              <textarea
                name="company-description"
                placeholder="Briefly describe your company and the opportunities you recruit for."
                value={form.company_description}
                onChange={e =>
                  setField(
                    'company_description',
                    e.target.value
                  )
                }
                style={{
                  minHeight: 90
                }}
              />

            </>

          )}


          {/* MESSAGE */}

          {message && (

            <div className="message">
              {message}
            </div>

          )}


          {/* MAIN BUTTON */}

          <button
            type="submit"
            className="btn primary full"
            disabled={busy}
          >

            {busy
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign in to ONSTOOD'
                : 'Create my free account'}

          </button>

        </form>


        {/* PASSWORD */}

        {mode === 'login' && (

          <>

            <button
              type="button"
              className="muted"
              onClick={() => {
                setMode('forgot');
                setMessage('');
              }}
              disabled={busy}
            >
              Forgot password?
            </button>

          </>

        )}


        <small className="muted">
          Secure authentication powered by Supabase.
        </small>

        <div className="onstood-auth-credit">
          Created by <strong>AN</strong>
          <span>•</span>
          Powered by <strong>AI</strong>
        </div>

      </div>

    </div>

  );

}

export function ResetPassword({ onDone }) {

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);


  async function updatePassword(event) {

    event.preventDefault();

    setMessage('');


    if (password.length < 8) {

      setMessage(
        'Password must be at least 8 characters.'
      );

      return;

    }


    if (password !== confirmPassword) {

      setMessage(
        'Passwords do not match.'
      );

      return;

    }


    setBusy(true);


    const {
      error
    } = await supabase.auth.updateUser({
      password
    });


    if (error) {

      setMessage(error.message);
      setBusy(false);
      return;

    }


    setSuccess(true);
    setBusy(false);

    // The password recovery link already created an authenticated
    // recovery session. Keep it and enter ONSTOOD immediately.
    await onDone();

  }


  return (

    <div className="auth-shell">
        <OnstoodAuthVisualStyles />

      <div className="auth-left">

        <div className="brand huge">
          <OnstoodWordmark /><span>.</span>
        </div>

        <h1>
          Create a new
          <br />
          password.
        </h1>

        <p>
          Choose a new password for your <OnstoodWordmark />
          account and get back to your student life.
        </p>

        <div className="auth-pills">

          <span>Secure</span>
          <span>Simple</span>
          <span><OnstoodWordmark /></span>

        </div>

      </div>


      <div className="auth-card">

        <div className="brand">
          <OnstoodWordmark /><span>.</span>
        </div>

        <p className="muted">
          Set your new password below.
        </p>


        <form onSubmit={updatePassword}>

          <input
            type="password"
            placeholder="New password"
            minLength="8"
            value={password}
            onChange={e =>
              setPassword(e.target.value)
            }
            required
          />


          <input
            type="password"
            placeholder="Confirm new password"
            minLength="8"
            value={confirmPassword}
            onChange={e =>
              setConfirmPassword(e.target.value)
            }
            required
          />


          {message && (

            <div className="message">
              {message}
            </div>

          )}


          <button
            type="submit"
            className="btn primary full"
            disabled={busy}
          >

            {busy
              ? 'Updating password…'
              : 'Update password'}

          </button>

        </form>


        <small className="muted">
          Secure authentication powered by Supabase.
        </small>

      </div>

    </div>

  );

}

export function GoogleAccountType({
  session,
  onDone
}) {

  const user =
    session?.user;

  const metadata =
    user?.user_metadata || {};

  const fullName =
    metadata.full_name ||
    metadata.name ||
    '';

  const nameParts =
    fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean);

  const [firstName, setFirstName] =
    useState(
      metadata.given_name ||
      nameParts[0] ||
      ''
    );

  const [lastName, setLastName] =
    useState(
      metadata.family_name ||
      nameParts.slice(1).join(' ') ||
      ''
    );

  const [role, setRole] =
    useState(null);

  const [companyName, setCompanyName] =
    useState('');

  const [companyRole, setCompanyRole] =
    useState('');

  const [busy, setBusy] =
    useState(false);

  const [message, setMessage] =
    useState('');


  async function finish() {

    if (!role || !user?.id) {
      return;
    }


    if (!firstName.trim()) {
      setMessage(
        'Please enter your first name.'
      );
      return;
    }


    if (!lastName.trim()) {
      setMessage(
        'Please enter your last name.'
      );
      return;
    }


    if (
      role === 'employer' &&
      !companyName.trim()
    ) {
      setMessage(
        'Please enter your company or organization name.'
      );
      return;
    }


    setBusy(true);
    setMessage('');


    const payload = {
      id: user.id,
      account_type: role,
      name:
        firstName.trim(),
      surname:
        lastName.trim(),
      social_name_edit_used: true,
      avatar_url:
        metadata.avatar_url ||
        metadata.picture ||
        null,
      university: '',
      faculty: '',
      degree: '',
      year: '',
      city: '',
      company_name:
        role === 'employer'
          ? companyName.trim()
          : null,
      company_role:
        role === 'employer'
          ? companyRole.trim()
          : null,
      company_website: null,
      company_description: null
    };


    const {
      data,
      error
    } = await supabase
      .from('profiles')
      .upsert(
        payload,
        {
          onConflict: 'id'
        }
      )
      .select()
      .single();


    if (error) {

      setMessage(error.message);
      setBusy(false);
      return;

    }


    setBusy(false);
    onDone(data);

  }


  return (
    <div className="auth-shell">
        <OnstoodAuthVisualStyles />

      <div className="auth-card card">

        <span className="eyebrow dark">
          WELCOME TO <OnstoodWordmark />
        </span>

        <h1>
          Complete your account
        </h1>

        <p className="muted">
          Before entering <OnstoodWordmark />, confirm the
          name that will identify you on the platform.
        </p>

        <div
          style={{
            marginTop: 16,
            padding: 14,
            borderRadius: 14,
            background: 'rgba(220,38,38,.06)',
            border: '1px solid rgba(220,38,38,.16)'
          }}
        >
          <b style={{ color: '#b91c1c' }}>
            Important
          </b>

          <div
            style={{
              marginTop: 5,
              fontSize: 13,
              lineHeight: 1.45,
              color: '#475569'
            }}
          >
            Your first name and last name can be saved only once.
            After you press Save, these two fields cannot be changed.
          </div>
        </div>

        <div
          className="grid2"
          style={{
            marginTop: 14,
            alignItems: 'start'
          }}
        >
          <label
            style={{
              minWidth: 0,
              width: '100%'
            }}
          >
            First name

            <input
              name="google-first-name"
              autoComplete="given-name"
              value={firstName}
              onChange={event =>
                setFirstName(
                  event.target.value
                )
              }
              placeholder="First name"
              style={{
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box'
              }}
            />
          </label>

          <label
            style={{
              minWidth: 0,
              width: '100%'
            }}
          >
            Last name

            <input
              name="google-last-name"
              autoComplete="family-name"
              value={lastName}
              onChange={event =>
                setLastName(
                  event.target.value
                )
              }
              placeholder="Last name"
              style={{
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box'
              }}
            />
          </label>
        </div>

        <div
          style={{
            marginTop: 18,
            fontWeight: 800
          }}
        >
          Account type
        </div>


        <div
          className="grid2"
          style={{
            marginTop: 18
          }}
        >

          <button
            type="button"
            className={
              role === 'student'
                ? 'card active'
                : 'card'
            }
            onClick={() =>
              setRole('student')
            }
            style={{
              textAlign: 'left',
              cursor: 'pointer'
            }}
          >
            <BookOpen size={24} />

            <h3>
              Student
            </h3>

            <p className="muted">
              Courses, documents, calendar,
              network, AI and career.
            </p>
          </button>


          <button
            type="button"
            className={
              role === 'employer'
                ? 'card active'
                : 'card'
            }
            onClick={() =>
              setRole('employer')
            }
            style={{
              textAlign: 'left',
              cursor: 'pointer'
            }}
          >
            <BriefcaseBusiness
              size={24}
            />

            <h3>
              Employer
            </h3>

            <p className="muted">
              Publish opportunities,
              manage applicants and
              communicate with talent.
            </p>
          </button>

        </div>


        {role === 'employer' && (

          <div
            style={{
              display: 'grid',
              gap: 10,
              marginTop: 14
            }}
          >

            <input
              name="google-company-name"
              placeholder="Company / organization name"
              value={companyName}
              onChange={event =>
                setCompanyName(
                  event.target.value
                )
              }
            />

            <input
              name="google-company-role"
              placeholder="Your role · optional"
              value={companyRole}
              onChange={event =>
                setCompanyRole(
                  event.target.value
                )
              }
            />

          </div>

        )}


        {message && (

          <div
            className="notice"
            style={{
              marginTop: 12
            }}
          >
            {message}
          </div>

        )}


        <button
          type="button"
          className="btn primary full"
          disabled={
            !role ||
            !firstName.trim() ||
            !lastName.trim() ||
            busy
          }
          onClick={finish}
          style={{
            marginTop: 16
          }}
        >
          {
            busy
              ? 'Saving…'
              : (
                role
                  ? 'Save and continue'
                  : 'Choose Student or Employer'
              )
          }
        </button>

      </div>

    </div>
  );

}



const ONSTOOD_AUTH_VISUAL_STYLES = `
  .auth-shell {
    position: relative;
    min-height: 100vh;
    overflow: hidden;
    background-image:
      linear-gradient(90deg, rgba(20,28,38,.18) 0%, rgba(20,28,38,.08) 47%, rgba(255,255,255,.08) 66%, rgba(255,255,255,.42) 100%),
      url("${authLibrary11am}") !important;
    background-size: cover !important;
    background-position: center 52% !important;
    background-repeat: no-repeat !important;
  }

  .auth-left {
    position: relative;
    isolation: isolate;
    min-height: 100vh;
    overflow: visible;
    background: transparent !important;
  }

  .auth-left::before {
    content:"";
    position:absolute;
    inset:0;
    z-index:-2;
    pointer-events:none;
    background:
      linear-gradient(90deg, rgba(7,15,24,.22) 0%, rgba(7,15,24,.06) 76%, transparent 100%),
      radial-gradient(circle at 18% 12%,rgba(255,255,255,.08),transparent 26%),
      radial-gradient(circle at 54% 70%,rgba(255,255,255,.13),transparent 31%);
  }

  .auth-card {
    position: relative;
    z-index: 10;
    width: min(430px, 92vw) !important;
    max-width: 430px !important;
    padding: 32px 34px !important;
    border-radius: 26px !important;
    box-shadow: 0 24px 70px rgba(55,45,120,.15) !important;
  }

  .auth-card .btn.subtle.full {
    position: relative;
    min-height: 46px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  /* Keep the Google mark in normal flex flow. The previous absolute
     positioning made the icon jump/overlap the label on hover. */
  .google-official-g {
    width: 19px;
    height: 19px;
    flex: 0 0 19px;
    position: static;
    left: auto;
    transform: none;
  }

  @media (min-width: 1100px) {
    .auth-card {
      transform: translateX(34px);
    }
  }


  .onstood-knowledge-flow {
    position:absolute;
    left:1%;
    right:-10%;
    bottom:8.5vh;
    height:min(25vh,235px);
    pointer-events:none;
  }

  .knowledge-circuit-svg {
    position:absolute;
    left:-2%;
    right:0;
    bottom:0;
    width:104%;
    height:88%;
    overflow:visible;
  }

  .circuit-base {
    fill:none;
    stroke:rgba(255,255,255,.30);
    stroke-width:1.05;
    vector-effect:non-scaling-stroke;
  }

  .circuit-pulse {
    fill:none;
    stroke:#fff;
    stroke-width:2.2;
    stroke-linecap:round;
    vector-effect:non-scaling-stroke;
    stroke-dasharray:2.2 97.8;
    filter:url(#onstoodGlow);
    animation:onstoodCircuitTravel var(--duration) ease-in-out infinite;
    animation-delay:var(--delay);
  }

  .pulse-1 { animation-direction:reverse; opacity:.82; }
  .pulse-2 { animation-direction:alternate; opacity:.66; }
  .pulse-3 { animation-direction:alternate-reverse; opacity:.92; }

  @keyframes onstoodCircuitTravel {
    0%   { stroke-dashoffset:100; opacity:.10; }
    12%  { opacity:.65; }
    34%  { opacity:1; }
    58%  { opacity:.35; }
    76%  { opacity:.88; }
    100% { stroke-dashoffset:0; opacity:.08; }
  }

  .circuit-node {
    fill:#fff;
    filter:url(#onstoodGlow);
    animation:onstoodNodePulse 5.8s ease-in-out infinite;
  }
  .node-1 { animation-delay:-1.7s; }
  .node-2 { animation-delay:-3.4s; }

  @keyframes onstoodNodePulse {
    0%,100% { opacity:.18; }
    50% { opacity:.92; }
  }

  .knowledge-book {
    position:absolute;
    bottom:14%;
    width:88px;
    height:62px;
    z-index:4;
    filter:drop-shadow(0 12px 15px rgba(64,43,170,.24));
  }
  .knowledge-book-left { left:5%; transform:rotate(-7deg); }
  .knowledge-book-right { right:14%; transform:rotate(7deg); }

  .book-cover {
    position:absolute; inset:0;
    border-radius:8px 15px 15px 7px;
    border:1px solid rgba(255,255,255,.72);
    background:linear-gradient(145deg,#7766ee,#5542c8);
    box-shadow:inset 0 0 20px rgba(255,255,255,.16),0 0 20px rgba(255,255,255,.22);
  }
  .book-pages {
    position:absolute; left:9px; right:3px; bottom:-8px; height:15px;
    border-radius:0 0 12px 6px;
    background:repeating-linear-gradient(to bottom,#fff 0 1px,#dcd8ff 1px 3px);
    opacity:.88;
  }
  .book-spine {
    position:absolute; left:7px; top:7px; bottom:4px; width:10px;
    border-right:1px solid rgba(255,255,255,.48);
    border-radius:8px;
  }

  .knowledge-chip {
    position:absolute;
    left:50%;
    bottom:9%;
    width:92px;
    height:92px;
    z-index:6;
    transform:translateX(-50%) rotate(45deg);
    border-radius:22px;
    border:2px solid rgba(255,255,255,.88);
    background:linear-gradient(145deg,#5038d2,#7657f3 52%,#a985ff);
    box-shadow:0 0 0 8px rgba(255,255,255,.10),0 0 28px rgba(255,255,255,.72),0 0 60px rgba(100,69,255,.56);
    animation:onstoodChipPulse 4.5s ease-in-out infinite;
  }
  .knowledge-chip::before,.knowledge-chip::after {
    content:"";
    position:absolute;
    inset:-13px 17px;
    border-top:5px dotted rgba(255,255,255,.86);
    border-bottom:5px dotted rgba(255,255,255,.86);
  }
  .knowledge-chip::after { transform:rotate(90deg); }
  .knowledge-chip-core {
    position:absolute; inset:25px;
    display:grid; place-items:center;
    border:1px solid rgba(255,255,255,.72);
    border-radius:12px;
    color:#fff; font-size:31px; font-weight:900;
    transform:rotate(-45deg);
    text-shadow:0 0 15px #fff;
  }
  @keyframes onstoodChipPulse {
    0%,100% { filter:brightness(.96); }
    45% { filter:brightness(1.18); }
    62% { filter:brightness(1.02); }
    76% { filter:brightness(1.22); }
  }

  .knowledge-label {
    position:absolute; z-index:8;
    padding:6px 12px;
    border:1px solid rgba(255,255,255,.55);
    border-radius:999px;
    color:#fff;
    background:rgba(90,65,205,.17);
    backdrop-filter:blur(7px);
    font-size:12px;
    box-shadow:0 5px 20px rgba(70,50,170,.13);
  }
  .knowledge-label-left { left:6%; bottom:53%; }
  .knowledge-label-center { left:50%; bottom:0; transform:translateX(-50%); }
  .knowledge-label-right { right:15%; bottom:53%; }

  .onstood-auth-credit {
    margin-top:20px;
    padding-top:15px;
    border-top:1px solid rgba(15,23,42,.08);
    text-align:center;
    color:#667085;
    font-size:12px;
  }
  .onstood-auth-credit span { margin:0 8px; opacity:.55; }
  .onstood-auth-credit strong { color:#6557ee; font-weight:800; }


  /* === OnStood 2030 auth scene: visual-only, no auth logic changed === */
  .auth-shell::before {
    content:"";
    position:absolute;
    inset:0;
    pointer-events:none;
    z-index:1;
    background:
      radial-gradient(circle at 54% 37%, rgba(116,92,255,.16), transparent 19%),
      linear-gradient(115deg, transparent 0 51%, rgba(255,255,255,.06) 51.2%, transparent 51.5%);
    mix-blend-mode:screen;
  }

  .auth-left::after {
    content:"";
    position:absolute;
    width:72%;
    height:44%;
    left:18%;
    bottom:5%;
    pointer-events:none;
    opacity:.28;
    background-image:
      linear-gradient(rgba(255,255,255,.16) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,.13) 1px, transparent 1px);
    background-size:34px 34px;
    transform:perspective(500px) rotateX(67deg) scaleY(.75);
    transform-origin:center bottom;
    mask-image:linear-gradient(to top,#000,transparent 84%);
  }

  .onstood-future-auth {
    isolation:isolate;
    overflow:hidden;
    border:1px solid rgba(255,255,255,.62) !important;
    background:
      linear-gradient(145deg, rgba(255,255,255,.90), rgba(249,248,255,.78)) !important;
    backdrop-filter:blur(24px) saturate(1.15);
    -webkit-backdrop-filter:blur(24px) saturate(1.15);
    box-shadow:
      0 32px 90px rgba(27,22,68,.22),
      0 0 0 1px rgba(112,86,255,.07) inset,
      0 1px 0 rgba(255,255,255,.95) inset !important;
  }

  .onstood-future-auth::before {
    content:"";
    position:absolute;
    inset:-1px;
    z-index:-2;
    border-radius:inherit;
    background:conic-gradient(from 210deg at 50% 50%, transparent 0 20%, rgba(96,72,255,.28), transparent 38% 67%, rgba(82,189,255,.22), transparent 85%);
    filter:blur(15px);
    opacity:.68;
    animation:onstoodAuthHalo 8s linear infinite;
  }

  .onstood-future-auth::after {
    content:"";
    position:absolute;
    width:180px;
    height:180px;
    right:-80px;
    top:-92px;
    z-index:-1;
    border-radius:50%;
    background:radial-gradient(circle, rgba(114,88,255,.17), transparent 66%);
  }

  @keyframes onstoodAuthHalo {
    0% { transform:rotate(0deg) scale(1.02); }
    50% { transform:rotate(180deg) scale(1.05); }
    100% { transform:rotate(360deg) scale(1.02); }
  }

  .campus-book-portal {
    position:absolute;
    z-index:20;
    right:-142px;
    top:47%;
    width:360px;
    height:250px;
    transform:translateY(-50%);
    border:0;
    padding:0;
    background:transparent;
    color:inherit;
    cursor:pointer;
    perspective:1200px;
    pointer-events:auto;
    filter:drop-shadow(0 24px 28px rgba(20,16,68,.22));
  }

  .campus-book-aura {
    position:absolute;
    width:240px;
    height:150px;
    left:66px;
    top:52px;
    border-radius:50%;
    background:radial-gradient(circle, rgba(117,90,255,.32), rgba(96,158,255,.11) 48%, transparent 72%);
    filter:blur(18px);
    animation:campusAura 4.2s ease-in-out infinite;
  }

  .campus-book-stage {
    position:absolute;
    inset:0;
    transform-style:preserve-3d;
    animation:campusBookArrive 11s cubic-bezier(.22,.82,.2,1) infinite;
  }

  .campus-book-shadow {
    position:absolute;
    left:65px;
    top:184px;
    width:244px;
    height:32px;
    border-radius:50%;
    background:rgba(21,17,64,.24);
    filter:blur(12px);
    transform:rotate(-3deg);
  }

  .campus-book {
    position:absolute;
    left:59px;
    top:45px;
    width:246px;
    height:150px;
    transform-style:preserve-3d;
    transform:rotateX(7deg) rotateY(-7deg) rotateZ(-2deg);
  }

  .campus-book-back {
    position:absolute;
    inset:0;
    border-radius:11px 16px 16px 11px;
    background:linear-gradient(145deg,#2d206f,#5d46db 54%,#856cff);
    box-shadow:0 12px 28px rgba(42,28,126,.28), inset 0 0 0 1px rgba(255,255,255,.34);
  }

  .campus-book-pages {
    position:absolute;
    top:7px;
    width:119px;
    height:136px;
    padding:17px 14px;
    box-sizing:border-box;
    background:
      linear-gradient(90deg, rgba(112,90,255,.05), transparent 14%),
      repeating-linear-gradient(0deg,#fffefb 0 3px,#fbfaf5 3px 5px);
    color:#26223c;
    border:1px solid rgba(81,69,123,.10);
    box-shadow:inset 0 0 20px rgba(55,44,108,.07);
    overflow:hidden;
    opacity:0;
    animation:campusPageReveal 11s ease-in-out infinite;
  }

  .campus-book-pages-left {
    left:4px;
    border-radius:10px 4px 4px 10px;
    transform-origin:right center;
  }

  .campus-book-pages-right {
    right:4px;
    border-radius:4px 10px 10px 4px;
    transform-origin:left center;
    display:flex;
    flex-direction:column;
    justify-content:center;
    gap:10px;
    text-align:left;
  }

  .campus-book-pages strong {
    display:block;
    margin-top:8px;
    font-size:17px;
    line-height:1.04;
    letter-spacing:-.035em;
  }

  .campus-book-pages small {
    display:block;
    font-size:9px;
    line-height:1.35;
    color:#676178;
  }

  .campus-book-pages-right span {
    font-size:11px;
    font-weight:800;
    line-height:1.32;
  }

  .campus-page-kicker {
    display:inline-flex;
    align-items:center;
    height:20px;
    padding:0 8px;
    border-radius:999px;
    background:linear-gradient(135deg,#5f4cff,#8d73ff);
    color:#fff;
    font-size:8px;
    font-weight:950;
    letter-spacing:.16em;
    box-shadow:0 5px 12px rgba(92,73,224,.22);
  }

  .campus-book-front {
    position:absolute;
    inset:0;
    z-index:5;
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    gap:6px;
    border-radius:10px 16px 16px 10px;
    transform-origin:left center;
    transform-style:preserve-3d;
    backface-visibility:hidden;
    background:
      radial-gradient(circle at 72% 18%, rgba(255,255,255,.28), transparent 23%),
      linear-gradient(145deg,#24175f,#553bd4 53%,#8065f5);
    color:#fff;
    box-shadow:inset 0 0 0 1px rgba(255,255,255,.32), inset 12px 0 18px rgba(16,9,59,.24);
    animation:campusCoverOpen 11s cubic-bezier(.68,-.02,.18,1.02) infinite;
  }

  .campus-book-mark {
    font-size:11px;
    font-weight:950;
    letter-spacing:-.02em;
  }
  .campus-book-front strong { font-size:21px; letter-spacing:-.045em; }
  .campus-book-front small {
    padding:4px 8px;
    border:1px solid rgba(255,255,255,.34);
    border-radius:999px;
    font-size:8px;
    letter-spacing:.1em;
    text-transform:uppercase;
  }

  .campus-book-cta {
    position:absolute;
    left:94px;
    bottom:8px;
    z-index:30;
    padding:6px 10px;
    border:1px solid rgba(255,255,255,.44);
    border-radius:999px;
    background:rgba(26,21,67,.42);
    color:#fff;
    backdrop-filter:blur(10px);
    font-size:9px;
    font-weight:800;
    opacity:0;
    animation:campusCtaReveal 11s ease-in-out infinite;
  }

  .campus-book-portal:hover .campus-book-stage { animation-play-state:paused; }
  .campus-book-portal:hover .campus-book-aura { transform:scale(1.12); }

  @keyframes campusBookArrive {
    0%,5% { transform:translate3d(-520px,40px,-180px) rotate(-13deg) scale(.54); opacity:0; }
    13% { opacity:1; }
    22%,78% { transform:translate3d(0,0,0) rotate(0) scale(1); opacity:1; }
    89%,100% { transform:translate3d(-500px,28px,-130px) rotate(-10deg) scale(.60); opacity:0; }
  }

  @keyframes campusCoverOpen {
    0%,24% { transform:rotateY(0deg); }
    35%,69% { transform:rotateY(-164deg); }
    80%,100% { transform:rotateY(0deg); }
  }

  @keyframes campusPageReveal {
    0%,28% { opacity:0; }
    36%,70% { opacity:1; }
    79%,100% { opacity:0; }
  }

  @keyframes campusCtaReveal {
    0%,39% { opacity:0; transform:translateY(5px); }
    48%,69% { opacity:1; transform:translateY(0); }
    78%,100% { opacity:0; transform:translateY(5px); }
  }

  @keyframes campusAura {
    0%,100% { opacity:.55; transform:scale(.92); }
    50% { opacity:1; transform:scale(1.08); }
  }

  @media (min-width:1100px) and (max-width:1280px) {
    .campus-book-portal { right:-128px; transform:translateY(-50%) scale(.88); }
  }

  /* Keep the real library photo visible on tablet/mobile too.
     Global styles hide .auth-left at <=1024px, so we turn it into a
     full-screen visual background layer instead of removing it. */
  @media (max-width:1024px) {
    .auth-shell {
      position: relative !important;
      min-height: 100dvh !important;
      background-image:
        linear-gradient(160deg, rgba(18,24,32,.14) 0%, rgba(30,36,44,.05) 44%, rgba(255,255,255,.14) 72%, rgba(255,255,255,.28) 100%),
        url("${authLibrary11am}") !important;
      background-size: cover !important;
      background-position: center center !important;
      background-repeat: no-repeat !important;
    }

    .auth-left {
      display: block !important;
      position: absolute !important;
      inset: 0 !important;
      min-height: 100% !important;
      padding: 0 !important;
      z-index: 0 !important;
      pointer-events: none !important;
      background-image:
        linear-gradient(160deg, rgba(18,24,32,.12) 0%, rgba(30,36,44,.03) 46%, rgba(255,255,255,.10) 74%, rgba(255,255,255,.20) 100%),
        url("${authLibrary11am}") !important;
      background-size: cover !important;
      background-position: center center !important;
      background-repeat: no-repeat !important;
    }

    .auth-left > * {
      display: none !important;
    }

    .auth-card {
      position: relative !important;
      z-index: 10 !important;
    }
  }

  @media (max-width:900px) {
    .auth-card {
      width: min(92vw, 430px) !important;
      padding: 28px 24px !important;
      transform: none !important;
    }

    .auth-shell {
      overflow:auto;
      background-image:
        linear-gradient(160deg, rgba(18,24,32,.18) 0%, rgba(30,36,44,.08) 42%, rgba(255,255,255,.20) 72%, rgba(255,255,255,.34) 100%),
        url("${authLibrary11am}") !important;
      background-size: cover !important;
      background-position: center center !important;
      background-repeat: no-repeat !important;
      background-attachment: scroll !important;
    }
    .auth-left { min-height:auto; }
    .onstood-knowledge-flow {
      position:relative; left:auto; right:auto; bottom:auto;
      width:100%; height:205px; margin-top:22px;
    }
    .knowledge-book { width:72px; height:52px; }
    .knowledge-chip { width:82px; height:82px; border-radius:16px; }
    .knowledge-chip-core { inset:17px; font-size:22px; }
    .knowledge-label { font-size:10px; padding:4px 8px; }
  }

  /* Register stays only slightly larger than Sign in and never spills outside its card. */
  .auth-card form > input,
  .auth-card form > select,
  .auth-card form > textarea,
  .auth-card form .grid2 > input,
  .auth-card form .grid2 > select {
    width:100%;
    min-width:0;
    max-width:100%;
  }

  .auth-card-register {
    width:min(500px, calc(100vw - 42px)) !important;
    max-width:500px !important;
    padding:24px 30px 22px !important;
  }
  .auth-card-register .tabs { margin-top:18px; }
  .auth-card-register form { gap:8px; margin-top:16px; }
  .auth-card-register input,
  .auth-card-register select { padding:10px 12px; min-height:42px; }
  .auth-card-register .grid2 { gap:10px; }
  .auth-card-register .onstood-auth-credit { margin-top:12px; padding-top:10px; }

  @media (min-width:901px) and (max-height:850px) {
    .auth-card-register { padding-top:20px !important; padding-bottom:18px !important; }
    .auth-card-register > .muted { margin:10px 0; }
    .auth-card-register .tabs { margin-top:12px; }
    .auth-card-register form { margin-top:12px; gap:7px; }
    .auth-card-register input, .auth-card-register select { min-height:40px; padding:9px 11px; }
    .auth-card-register .onstood-auth-credit { margin-top:8px; padding-top:8px; }
  }

  @media (max-width:1024px) {
    .campus-book-portal { display:none !important; }
  }

  @media (prefers-reduced-motion:reduce) {
    .circuit-pulse,.knowledge-chip,.onstood-future-auth::before,
    .campus-book-stage,.campus-book-front,.campus-book-pages,.campus-book-cta,.campus-book-aura { animation:none !important; }
    .campus-book-stage { transform:none !important; opacity:1 !important; }
    .campus-book-front { transform:rotateY(-164deg) !important; }
    .campus-book-pages,.campus-book-cta { opacity:1 !important; }
  }

.auth-shell.os-landing{display:grid!important;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);align-items:center;justify-items:center;gap:clamp(24px,5vw,80px);padding:clamp(24px,5vw,76px)!important;box-sizing:border-box;background:radial-gradient(ellipse at 12% 10%,#e8e9ff,transparent 50%),#f7f9ff!important;overflow:visible!important;color:#17203b}
.os-landing::before{display:none}.os-hero{width:100%;max-width:660px;min-width:0}.os-brand{font-size:32px;font-weight:850;margin-bottom:26px;color:#2557ad}.os-kicker{font-size:12px;font-weight:800;letter-spacing:.12em;color:#5542c8}.os-hero h1{font-size:clamp(40px,5vw,76px);line-height:1.02;letter-spacing:-.055em;color:#17203b;margin:14px 0}.os-hero p{font-size:18px;line-height:1.55;color:#49536b;margin:0 0 20px}.os-join{background:#5844d8;color:white;border:0;border-radius:12px;padding:15px 22px;font-size:16px;font-weight:750;cursor:pointer}.os-note{display:block;color:#49536b;margin:9px 0 22px}.os-demo{background:white;border:1px solid #dce1f2;border-radius:20px;padding:20px;box-shadow:0 14px 40px #263b7810}.os-options,.os-features{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.os-options button{border:1px solid #dce1f2;background:white;color:#34405c;border-radius:9px;padding:9px 12px;cursor:pointer}.os-options button[aria-pressed=true]{background:#ece9ff;color:#4934b9;border-color:#a99cf0}.os-answer{background:#f6f7fc;padding:14px;border-radius:12px;line-height:1.5}.os-answer p{font-size:15px;margin:8px 0 0}.os-demo small{display:block;color:#56617a;margin-top:8px}.os-link{display:block;background:none;border:0;color:#4934b9;font-weight:750;padding:12px 0;cursor:pointer;text-align:left}.os-features span{background:#e9edf8;border-radius:8px;padding:7px 10px;font-size:13px;color:#34405c}.os-landing .auth-card{transform:none!important;background:white!important;width:100%!important;box-sizing:border-box}.os-landing .auth-card::before,.os-landing .auth-card::after{display:none}.os-landing .onstood-apple-auth-btn{display:none!important}.os-landing .onstood-social-auth-row{display:flex!important}.os-landing .onstood-google-auth-btn{width:100%!important}.os-landing button:focus-visible{outline:3px solid #7663e5;outline-offset:3px}
@media(max-width:850px){.auth-shell.os-landing{grid-template-columns:minmax(0,1fr);padding:22px!important;gap:22px}.os-brand{margin-bottom:18px}.os-landing .auth-card{max-width:500px!important}}

.os-optional{padding:8px 0;color:#49536b}.os-optional summary{cursor:pointer;margin-bottom:8px}.os-optional input,.os-optional select{width:100%;box-sizing:border-box;margin-bottom:8px}.os-optional summary:focus-visible{outline:3px solid #7663e5;outline-offset:3px}
`

function OnstoodAuthVisualStyles() {
  return <style>{ONSTOOD_AUTH_VISUAL_STYLES}</style>;
}
