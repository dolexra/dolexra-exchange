'use client';
import { useEffect, useState } from 'react';

export default function AdminAnalyticsPage() {
  const [stats, setStats] = useState({ tokens: 0, activePools: 0, totalPools: 0 });

  useEffect(() => {
    fetch('/api/tokens').then(r=>r.json()).then(d=>{
      setStats(s=>({...s,tokens:d.tokens?.length||0}));
    });
    fetch('/api/admin/staking').then(r=>r.json()).then(d=>{
      const pools = d.pools||[];
      setStats(s=>({...s,totalPools:pools.length,activePools:pools.filter((p:{isActive:number})=>p.isActive).length}));
    });
  }, []);

  return (
    <div>
      <h1 style={{color:'#ffffff',fontSize:'1.6rem',fontWeight:800,marginBottom:'2rem'}}>Analytics</h1>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'1.5rem',marginBottom:'2rem'}}>
        {[
          {label:'Total Listed Tokens',value:stats.tokens,color:'#00f2ff'},
          {label:'Active Staking Pools',value:stats.activePools,color:'#00ff88'},
          {label:'Total Staking Pools',value:stats.totalPools,color:'#ffffff'},
        ].map(s=>(
          <div key={s.label} style={{background:'rgba(255,255,255,0.03)',border:'1px solid rgba(0,242,255,0.1)',borderRadius:'16px',padding:'1.5rem',textAlign:'center'}}>
            <div style={{color:s.color,fontSize:'2.5rem',fontWeight:800}}>{s.value}</div>
            <div style={{color:'rgba(255,255,255,0.5)',fontSize:'0.85rem'}}>{s.label}</div>
          </div>
        ))}
      </div>
      <div style={{background:'rgba(255,255,255,0.02)',border:'1px solid rgba(0,242,255,0.1)',borderRadius:'16px',padding:'1.5rem'}}>
        <h3 style={{color:'#ffffff',marginBottom:'1rem'}}>Audit Log</h3>
        <p style={{color:'rgba(255,255,255,0.5)',fontSize:'0.85rem'}}>Admin actions are logged. View the audit log from the Settings page for detailed activity.</p>
      </div>
    </div>
  );
}
