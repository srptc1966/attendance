import React from 'react';
import { Card, CardContent } from '../ui/Card';
import { motion } from 'framer-motion';

export const StatCard = ({ title, value, icon: Icon, colorClass, delay = 0 }) => {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { delay } }
      }}
      initial="hidden"
      animate="show"
    >
      <Card className="overflow-hidden relative group">
        <div className={`absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full opacity-20 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:opacity-40 ${colorClass.split(' ')[0]}`} />
        <CardContent className="p-3.5 sm:p-4 flex items-center gap-3 relative z-10">
          <motion.div 
            whileHover={{ rotate: 5, scale: 1.1 }}
            className={`h-10 w-10 sm:h-12 sm:w-12 rounded-xl shrink-0 flex items-center justify-center shadow-inner ${colorClass}`}
          >
            <Icon className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.5} />
          </motion.div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-xs font-bold text-slate-500 tracking-wider uppercase leading-tight truncate" title={title}>{title}</p>
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-800 mt-0.5 tracking-tight">{value}</h3>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
