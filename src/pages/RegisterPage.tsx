import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { configStatus } from '../services/supabase';
import { AuthFrame } from '../components/AuthFrame';

export const RegisterPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const { session, loading, signUp, resendConfirmationEmail } = useAuth();
  const navigate = useNavigate();

  if (!loading && session) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault(); setFormError(null); setSuccessMessage(null); setResendMessage(null); setPendingConfirmationEmail(null);
    if (!email.trim() || !password || !confirmPassword) { setFormError('Complete each field to create your account.'); return; }
    if (password.length < 6) { setFormError('Use a password with at least 6 characters.'); return; }
    if (password !== confirmPassword) { setFormError('Those passwords don’t match yet.'); return; }
    try {
      setIsSubmitting(true);
      const cleanEmail = email.trim();
      const { requiresEmailConfirmation, alreadyRegistered } = await signUp(cleanEmail, password);
      if (alreadyRegistered) { setFormError('An account may already exist for this email. Try signing in or resend the confirmation email.'); setPendingConfirmationEmail(cleanEmail); }
      else if (requiresEmailConfirmation) { setPendingConfirmationEmail(cleanEmail); setSuccessMessage('Your account is ready. Confirm your email from the message we just sent, then sign in.'); }
      else { setSuccessMessage('Account created. Taking you to your dashboard…'); window.setTimeout(() => navigate('/dashboard', { replace: true }), 700); }
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Registration failed. Please try again.'); }
    finally { setIsSubmitting(false); }
  };

  const resend = async () => {
    if (!pendingConfirmationEmail) return;
    try { setIsResending(true); setResendMessage(null); await resendConfirmationEmail(pendingConfirmationEmail); setResendMessage('Confirmation sent. Check your inbox and spam folder.'); }
    catch (err) { setFormError(err instanceof Error ? err.message : 'Could not resend the confirmation email.'); }
    finally { setIsResending(false); }
  };

  return <AuthFrame>
    <div className="eyebrow">Get started</div>
    <h1>Create your account</h1>
    <p>Set up your personal workspace for tasks, calendar, and notes.</p>
    {!configStatus.isValid && configStatus.error && <div className="auth-feedback config-feedback" role="status"><AlertCircle />{configStatus.error}</div>}
    {formError && <div className="auth-feedback error-feedback" role="alert"><AlertCircle /><span>{formError}</span></div>}
    {successMessage && <div className="auth-feedback success-feedback" role="status"><CheckCircle2 /><span>{successMessage}</span></div>}
    {resendMessage && <div className="auth-feedback success-feedback" role="status"><Mail />{resendMessage}</div>}
    {pendingConfirmationEmail && <div className="confirmation-resend"><span>Didn’t receive your email?</span><button className="inline-action" type="button" disabled={isResending} onClick={() => void resend()}>{isResending ? 'Sending…' : 'Resend confirmation'}</button></div>}
    <form onSubmit={handleSubmit}>
      <label>Email address<input id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
      <label>Password<input id="password" name="password" type="password" autoComplete="new-password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" /></label>
      <label>Confirm password<input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required minLength={6} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter it once more" /></label>
      <button type="submit" disabled={isSubmitting || loading}>{isSubmitting ? <><Loader2 className="animate-spin" />Creating your account…</> : 'Create account'}</button>
    </form>
    <div className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></div>
  </AuthFrame>;
};
