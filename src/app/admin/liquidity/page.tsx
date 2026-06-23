'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminLiquidityPage() {
  const [tokens, setTokens] = useState<{id:string;symbol:string;name:string;logoUrl?:string}[]>([]);

  useEffect(() => {
    fetch('/api/tokens').then(r=>r.json()).then(d=>setTokens(d.tokens||[]));
  }, []);

  return (
    <div>
      <h1 style={{color:'#ffffff',fontSize:'1.6rem',fontWeight:800,marginBottom:'0.5rem'}}>Liquidity Management</h1>
      <p style={{color:'rgba(255,255,255,0.5)',marginBottom:'2rem'}}>Manage liquidity pool visibility and featured status</p>
      
      <div style={{background:'rgba(0,242,255,0.04)',border:'1px solid rgba(0,242,255,0.15)',borderRadius:'16px',padding:'1.5rem',marginBottom:'2rem'}}>
        <h3 style={{color:'#00f2ff',margin:'0 0 0.75rem'}}>Pool Discovery</h3>
        <p style={{color:'rgba(255,255,255,0.6)',fontSize:'0.9rem',lineHeight:1.6,margin:0}}>
          Liquidity pools are auto-discovered from PancakeSwap V2 and V3 for all admin-listed tokens.
          No manual pool configuration required. When a user selects tokens, the system automatically
          finds the best available pool across V2 and V3 with all fee tiers.
        </p>
      </div>

      <h3 style={{color:'#ffffff',marginBottom:'1rem'}}>Active Tokens for Liquidity</h3>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:'1rem'}}>
        {tokens.map(t=>(
          <div key={t.id} style={{background:'rgba(255,255,255,0.02)',border:'1px solid rgba(0,242,255,0.1)',borderRadius:'12px',padding:'1rem',display:'flex',alignItems:'center',gap:'10px'}}>
            {t.logoUrl?<img src={t.logoUrl} alt="" style={{width:'32px',height:'32px',borderRadius:'50%'}} onError={e=>{e.currentTarget.style.display='none'}}/>
              :<div style={{width:'32px',height:'32px',borderRadius:'50%',background:'rgba(0,242,255,0.15)',display:'flex',alignItems:'center',justifyContent:'center',color:'#00f2ff',fontWeight:700}}>{t.symbol[0]}</div>}
            <div>
              <div style={{color:'#ffffff',fontWeight:600,fontSize:'0.9rem'}}>{t.symbol}</div>
              <div style={{color:'rgba(255,255,255,0.4)',fontSize:'0.72rem'}}>{t.name}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={{marginTop:'2rem',textAlign:'center'}}>
        <Link href="/liquidity" style={{color:'#00f2ff',textDecoration:'none',fontSize:'0.9rem'}}>
          → View Liquidity Interface
        </Link>
      </div>
    </div>
  );
}
