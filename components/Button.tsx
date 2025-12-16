import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  fullWidth = false, 
  className = '', 
  ...props 
}) => {
  const baseStyles = "px-6 py-3 rounded-lg font-cinzel font-bold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg active:scale-95";
  
  const variants = {
    primary: "bg-amber-600 hover:bg-amber-500 text-white border border-amber-400",
    secondary: "bg-slate-700 hover:bg-slate-600 text-slate-100 border border-slate-500",
    danger: "bg-red-700 hover:bg-red-600 text-white border border-red-500",
    outline: "bg-transparent border-2 border-amber-600 text-amber-500 hover:bg-amber-600/10"
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};