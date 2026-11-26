import React, { useState, useContext, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, User, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { AppContext } from '../../context/AppContext';
import { StarsBackground } from '../../components/ui/StarsBackground';
import { supabase } from '../../lib/supabase';

const roleTitles = {
  faculty: 'Faculty Portal',
  hod: 'HOD Portal',
  admin: 'Principal (Admin) Portal',
  superadmin: 'Super Admin Portal'
};

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isOAuthLoading, setIsOAuthLoading] = useState(false);

  const { login, showToast } = useContext(AppContext);
  const navigate = useNavigate();
  const location = useLocation();

  const savedOAuthRole = localStorage.getItem('ams_oauth_role');
  const selectedRole = location.state?.role || savedOAuthRole || 'faculty';
  const isGoogleAuthRole = selectedRole === 'faculty' || selectedRole === 'hod';

  const completeOAuthLogin = useCallback(async (session) => {
    if (!session?.user?.email) return;

    const targetRole = localStorage.getItem('ams_oauth_role') || selectedRole;
    if (targetRole !== 'faculty' && targetRole !== 'hod') return;

    const googleEmail = session.user.email.trim().toLowerCase();
    setIsOAuthLoading(true);
    setError('');

    try {
      if (!googleEmail.endsWith('@srptc.ac.in')) {
        await supabase.auth.signOut();
        localStorage.removeItem('ams_oauth_role');
        throw new Error(
          `Access denied: "${googleEmail}" is not a @srptc.ac.in college email. Please sign in with your @srptc.ac.in account or use Username & Password.`
        );
      }

      const { data: roleUsers, error: queryError } = await supabase
        .from('users')
        .select('id, name, username, email, role, department')
        .eq('role', targetRole);

      if (queryError) throw queryError;

      const matchedUser = (roleUsers || []).find(
        u => (u.email || '').trim().toLowerCase() === googleEmail
      );

      if (!matchedUser) {
        await supabase.auth.signOut();
        localStorage.removeItem('ams_oauth_role');
        throw new Error(
          `The Google account "${googleEmail}" is not registered for ${roleTitles[targetRole]}. Please contact the Super Admin.`
        );
      }

      localStorage.removeItem('ams_oauth_role');
      login(matchedUser.role, matchedUser, session.access_token || 'supabase-oauth');
      showToast(`Welcome back, ${matchedUser.name}!`, 'success');

      if (matchedUser.role === 'hod') navigate('/hod/dashboard', { replace: true });
      else navigate('/faculty/submit', { replace: true });
    } catch (err) {
      setError(err.message || 'Google Sign-In failed.');
    } finally {
      setIsOAuthLoading(false);
    }
  }, [login, navigate, selectedRole, showToast]);

  // Handle Google OAuth redirect callback
  useEffect(() => {
    let mounted = true;

    const checkSession = async () => {
      if (!localStorage.getItem('ams_oauth_role')) return;
      const { data } = await supabase.auth.getSession();
      if (mounted && data?.session) {
        completeOAuthLogin(data.session);
      }
    };

    checkSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && localStorage.getItem('ams_oauth_role')) {
        completeOAuthLogin(session);
      }
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, [completeOAuthLogin]);

  const handleGoogleLogin = async () => {
    setError('');
    setIsOAuthLoading(true);
    localStorage.setItem('ams_oauth_role', selectedRole);

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/login`,
        queryParams: {
          prompt: 'select_account',
          hd: 'srptc.ac.in'
        }
      }
    });

    if (oauthError) {
      localStorage.removeItem('ams_oauth_role');
      setIsOAuthLoading(false);
      setError(oauthError.message || 'Could not start Google Sign-In.');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedUsername = username.trim();
    const trimmedPassword = password.trim();

    try {
      let authenticatedUser = null;

      // Prefer server-side bcrypt verification RPC
      const { data: rpcUsers, error: rpcError } = await supabase.rpc('verify_user_login', {
        p_username: trimmedUsername,
        p_password: trimmedPassword,
        p_role: selectedRole
      });

      if (!rpcError && Array.isArray(rpcUsers) && rpcUsers.length > 0) {
        authenticatedUser = rpcUsers[0];
      } else if (rpcError && /Too many failed/i.test(rpcError.message || '')) {
        throw new Error(rpcError.message);
      } else if (rpcError && /verify_user_login|function|PGRST202/i.test(rpcError.message || rpcError.code || '')) {
        // Fallback if RPC has not been deployed to Supabase yet
        const { data: user, error: queryError } = await supabase
          .from('users')
          .select('id, name, username, email, role, department')
          .eq('username', trimmedUsername)
          .eq('password', trimmedPassword)
          .eq('role', selectedRole)
          .single();

        if (queryError || !user) {
          throw new Error(`Invalid credentials for ${roleTitles[selectedRole]}`);
        }
        authenticatedUser = user;
      } else {
        throw new Error(`Invalid credentials for ${roleTitles[selectedRole]}`);
      }

      const safeUser = { ...authenticatedUser };
      delete safeUser.password;

      login(safeUser.role, safeUser, 'supabase-authenticated');
      showToast(`Welcome back, ${safeUser.name}!`, 'success');

      if (safeUser.role === 'superadmin') navigate('/superadmin/dashboard');
      else if (safeUser.role === 'admin') navigate('/admin/dashboard');
      else if (safeUser.role === 'hod') navigate('/hod/dashboard');
      else if (safeUser.role === 'faculty') navigate('/faculty/submit');
    } catch (err) {
      setError(err.message || 'Login failed');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-[radial-gradient(ellipse_at_bottom,_#f5f5f5_0%,_#fff_100%)] flex flex-col items-center justify-center p-4 relative overflow-hidden"
    >
      <StarsBackground starColor="#000" className="absolute inset-0 flex items-center justify-center" />

      {/* Abstract Background Elements */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] opacity-40 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(219,234,254,1) 0%, rgba(219,234,254,0) 70%)' }} />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] opacity-40 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(243,232,255,1) 0%, rgba(243,232,255,0) 70%)' }} />

      <button
        onClick={() => {
          localStorage.removeItem('ams_oauth_role');
          navigate('/');
        }}
        className="absolute top-4 left-4 sm:top-8 sm:left-8 flex items-center text-slate-500 hover:text-slate-800 transition-colors font-medium z-10 bg-white/80 px-4 py-2 rounded-full shadow-sm hover:shadow-md text-sm"
      >
        <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 mr-2" /> Back to Portals
      </button>

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-8 relative z-10 mt-12 sm:mt-0"
      >
        <div className="flex justify-center mb-4">
          <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100">
            <img src="https://srptc.ac.in/wp-content/uploads/2021/04/Polytechnic-1.png" alt="Logo" className="h-16 object-contain" />
          </div>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-slate-600 mb-1">Sri Ramakrishna Polytechnic College</h1>
        <p className="text-slate-500 font-medium">{roleTitles[selectedRole]} Login</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        whileHover={{ y: -6, boxShadow: "0 25px 50px -12px rgb(0 0 0 / 0.15), 0 0 0 1px rgb(99 102 241 / 0.1)" }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="bg-white/95 backdrop-blur-md shadow-xl rounded-2xl p-6 sm:p-8 w-full max-w-md border border-slate-200/60 relative z-10 mx-4 sm:mx-0"
      >
        <h2 className="text-xl font-bold text-text-primary mb-6 text-center">Sign In</h2>

        {error && (
          <div className="bg-red-50 text-danger-red text-sm p-3 rounded-lg mb-4 border border-red-100 text-center">
            {error}
          </div>
        )}

        {isGoogleAuthRole && (
          <div className="space-y-4 mb-5">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isOAuthLoading}
              className="w-full h-11 flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl border border-slate-300 shadow-sm hover:shadow transition-all cursor-pointer disabled:opacity-60 text-sm"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{isOAuthLoading ? 'Signing in...' : 'Sign in with @srptc.ac.in'}</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200"></div>
              <span className="flex-shrink mx-3 text-xs font-semibold text-slate-400 uppercase">Or Username &amp; Password</span>
              <div className="flex-grow border-t border-slate-200"></div>
            </div>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1">Username</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400" />
                </div>
                <Input
                  type="text"
                  placeholder="Enter username"
                  className="pl-10 h-11"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                  className="pl-10 pr-10 h-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-slate-600 transition-colors focus:outline-none"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full h-11 mt-4 shadow-md hover:shadow-lg transition-shadow">
              Login
            </Button>
          </form>
      </motion.div>

      {/* Footer */}
      <footer className="mt-8 text-center text-xs font-semibold text-slate-400 tracking-wider uppercase relative z-10 pb-4">
        Designed and Developed by Oakstone Innovations
      </footer>
    </motion.div>
  );
};

export default Login;
