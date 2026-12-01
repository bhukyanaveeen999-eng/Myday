import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { configStatus } from '../services/supabase';
import { AuthFrame } from '../components/AuthFrame';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const { session, loading, signIn, resendConfirmationEmail } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/dashboard';

  if (!loading && session) return <Navigate to={from} replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault(); setFormError(null); setNeedsConfirmation(false); setResendMessage(null);
    if (!email.trim() || !password) { setFormError('Enter your email and password to continue.'); return; }
    try { setIsSubmitting(true); await signIn(email.trim(), password); navigate(from, { replace: true }); }
    catch (err) {
      const message = err instanceof Error ? err.message : 'Sign in failed. Check your details and try again.';
      if (message.toLocaleLowerCase().includes('email not confirmed')) {
        setNeedsConfirmation(true);
        setFormError('Your email hasn’t been confirmed yet. Check your inbox or request a new confirmation email below.');
      } else setFormError(message);
    } finally { setIsSubmitting(false); }
  };

  const resend = async () => {
    const cleanEmail = email.trim(); if (!cleanEmail) return;
    try { setIsResending(true); setResendMessage(null); await resendConfirmationEmail(cleanEmail); setResendMessage('Confirmation sent. Check your inbox and spam folder.'); }
    catch (err) { setFormError(err instanceof Error ? err.message : 'Could not resend the confirmation email.'); }
    finally { setIsResending(false); }
  };

  return <AuthFrame>
    <div className="eyebrow">Welcome back</div>
    <h1>Sign in to MyDay</h1>
    <p>Enter your credentials to access your workspace.</p>
    {!configStatus.isValid && configStatus.error && <div className="auth-feedback config-feedback" role="status"><AlertCircle />{configStatus.error}</div>}
    {formError && <div className="auth-feedback error-feedback" role="alert"><AlertCircle /><span>{formError}{needsConfirmation && email.trim() && <button className="inline-action" type="button" disabled={isResending} onClick={() => void resend()}><Mail />{isResending ? 'Sending…' : 'Resend confirmation email'}</button>}</span></div>}
    {resendMessage && <div className="auth-feedback success-feedback" role="status"><Mail />{resendMessage}</div>}
    <form onSubmit={handleSubmit}>
      <label>Email address<input id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
      <label>Password<input id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></label>
      <button type="submit" disabled={isSubmitting || loading}>{isSubmitting ? <><Loader2 className="animate-spin" />Signing in…</> : 'Continue to MyDay'}</button>
    </form>
    <div className="auth-switch">New to MyDay? <Link to="/register">Create an account</Link></div>
  </AuthFrame>;
};
