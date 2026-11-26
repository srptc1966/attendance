import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GraduationCap, LayoutDashboard, UserCog, ShieldCheck } from 'lucide-react';
import { StarsBackground } from '../components/ui/StarsBackground';
import { supabase } from '../lib/supabase';
import SplitText from '../components/ui/SplitText';

const Landing = () => {
  const navigate = useNavigate();
  // Track which card is flipped (for touch support)
  const [flippedCard, setFlippedCard] = useState(null);

  useEffect(() => {
    const checkConnection = async () => {
      try {
        const { error } = await supabase
          .from('attendance_sessions')
          .select('id')
          .limit(1);
        
        if (error && error.code !== 'PGRST205') {
          console.error("Connection error:", error);
        } else {
          console.log("Local DB connected successfully");
        }
      } catch (err) {
        console.error("Connection exception:", err);
      }
    };

    checkConnection();
  }, []);

  const portals = [
    {
      id: 'faculty',
      title: 'Faculty Portal',
      description: 'Manage students and mark daily attendance seamlessly.',
      icon: GraduationCap,
      color: 'text-indigo-600',
      bgLight: 'bg-indigo-50',
      borderHover: 'hover:border-indigo-500',
      shadowHover: 'hover:shadow-indigo-200',
      borderColor: 'border-indigo-500',
    },
    {
      id: 'hod',
      title: 'HOD Portal',
      description: 'Oversee department analytics and finalize attendance.',
      icon: LayoutDashboard,
      color: 'text-purple-600',
      bgLight: 'bg-purple-50',
      borderHover: 'hover:border-purple-500',
      shadowHover: 'hover:shadow-purple-200',
      borderColor: 'border-purple-500',
    },
    {
      id: 'admin',
      title: 'Principal (Admin) Portal',
      description: 'View college-wide absentee reports and statistics.',
      icon: UserCog,
      color: 'text-rose-600',
      bgLight: 'bg-rose-50',
      borderHover: 'hover:border-rose-500',
      shadowHover: 'hover:shadow-rose-200',
      borderColor: 'border-rose-500',
    },
    {
      id: 'superadmin',
      title: 'Super Admin',
      description: 'System configuration and full user access management.',
      icon: ShieldCheck,
      color: 'text-emerald-600',
      bgLight: 'bg-emerald-50',
      borderHover: 'hover:border-emerald-500',
      shadowHover: 'hover:shadow-emerald-200',
      borderColor: 'border-emerald-500',
    }
  ];

  const handleSelectPortal = (role) => {
    navigate('/login', { state: { role } });
  };

  const handleCardClick = (portalId) => {
    // On touch devices, first tap flips, second tap navigates
    if (flippedCard === portalId) {
      handleSelectPortal(portalId);
    } else {
      setFlippedCard(portalId);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', bounce: 0.4 } }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }} 
      animate={{ opacity: 1, scale: 1 }} 
      exit={{ opacity: 0, scale: 0.98 }} 
      transition={{ duration: 0.3 }}
      className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden bg-[radial-gradient(ellipse_at_bottom,_#f5f5f5_0%,_#fff_100%)]"
    >
      {/* Animated Stars Background */}
      <StarsBackground starColor="#000" className="absolute inset-0 flex items-center justify-center" />

      {/* Abstract Background Elements */}
      <div className="absolute top-[-20%] left-[-10%] w-[60%] sm:w-[50%] h-[50%] opacity-40 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(219,234,254,1) 0%, rgba(219,234,254,0) 70%)' }} />
      <div className="absolute bottom-[-20%] right-[-10%] w-[60%] sm:w-[50%] h-[50%] opacity-40 pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(243,232,255,1) 0%, rgba(243,232,255,0) 70%)' }} />

      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-8 sm:mb-12 lg:mb-16 relative z-10 w-full px-2"
      >
        <div className="flex justify-center mb-4 sm:mb-6">
          <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-sm border border-slate-100">
            <img 
              src="https://srptc.ac.in/wp-content/uploads/2021/04/Polytechnic-1.png" 
              alt="Logo" 
              className="h-14 sm:h-20 w-auto object-contain" 
            />
          </div>
        </div>
        <SplitText
          text="Sri Ramakrishna Polytechnic College"
          className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-slate-800 tracking-tight mb-3 leading-tight"
          delay={40}
          duration={1.5}
          ease="power3.out"
          splitType="chars"
          from={{ opacity: 0, y: 40 }}
          to={{ opacity: 1, y: 0 }}
          threshold={0.1}
          rootMargin="-100px"
          textAlign="center"
          tag="h1"
        />
        <p className="text-slate-500 text-sm sm:text-lg md:text-xl font-medium max-w-2xl mx-auto px-2">
          Select your portal to securely access the Attendance Management System.
        </p>
      </motion.div>

      {/* Portal Cards */}
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 max-w-7xl w-full relative z-10 px-2 sm:px-4"
      >
        {portals.map((portal) => {
          const Icon = portal.icon;
          const isFlipped = flippedCard === portal.id;
          return (
            <motion.div
              key={portal.id}
              variants={itemVariants}
              className="group h-[260px] sm:h-[300px] lg:h-[320px] w-full [perspective:1000px] cursor-pointer"
              onClick={() => handleCardClick(portal.id)}
              onHoverStart={() => setFlippedCard(null)} // reset tap state on mouse hover devices
            >
              <div 
                className={`relative h-full w-full transition-transform duration-700 ease-in-out [transform-style:preserve-3d] ${isFlipped ? '[transform:rotateY(180deg)]' : ''} group-hover:[transform:rotateY(180deg)]`}
              >
                {/* Front of Card */}
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-8 bg-white rounded-3xl shadow-md border border-slate-100 [backface-visibility:hidden]">
                  <div className={`${portal.bgLight} p-4 sm:p-5 rounded-2xl mb-4 sm:mb-6 transition-transform duration-300 group-hover:scale-110`}>
                    <Icon className={`h-8 w-8 sm:h-10 sm:w-10 ${portal.color}`} strokeWidth={1.5} />
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-800 mb-2 text-center">{portal.title}</h2>
                  <p className="text-slate-400 text-xs sm:text-sm font-medium">Tap to view details</p>
                </div>

                {/* Back of Card */}
                <div className={`absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-8 bg-white rounded-3xl shadow-xl border-2 border-transparent ${portal.borderHover} ${portal.shadowHover} [backface-visibility:hidden] [transform:rotateY(180deg)]`}>
                  <div className={`${portal.bgLight} p-3 rounded-xl mb-3 sm:mb-4`}>
                    <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${portal.color}`} strokeWidth={2} />
                  </div>
                  <h2 className={`text-base sm:text-lg font-bold ${portal.color} mb-2 sm:mb-3 text-center`}>{portal.title}</h2>
                  <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-4 sm:mb-6 text-center">
                    {portal.description}
                  </p>
                  <span 
                    onClick={(e) => { e.stopPropagation(); handleSelectPortal(portal.id); }}
                    className={`inline-flex items-center justify-center w-full py-2.5 sm:py-3 px-4 text-sm font-semibold rounded-xl transition-colors duration-300 bg-slate-50 text-slate-700 hover:${portal.bgLight} hover:${portal.color} cursor-pointer`}
                  >
                    Enter Portal →
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Footer */}
      <footer className="mt-10 sm:mt-16 text-center text-xs font-semibold text-slate-400 tracking-wider uppercase relative z-10 pb-4 px-4">
        Designed and Developed by Oakstone Innovations
      </footer>
    </motion.div>
  );
};

export default Landing;
