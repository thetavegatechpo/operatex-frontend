import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert } from 'react-bootstrap';
import { Bell, MessageSquare, Settings2, ShieldAlert, History, ArrowRight } from 'lucide-react';
import { arr, err, useRA } from './_shared/RulesAlertsUI';
import './GuidedRules.css';

/** One simple entry point: see issues first, then configuration and machine controls.
 * Actual business actions remain in the existing six module pages. */
export default function RulesAlertsOverview() {
  const { api, has } = useRA('RULE_ENGINE');
  const rules = useQuery({
    queryKey: ['rules-alerts','home','rules'],
    queryFn: () => api.rule.config({limit:200,offset:0}),
    enabled: has('READ'), retry: 1, staleTime: 20000,
  });
  const alerts = useQuery({
    queryKey: ['rules-alerts','home','alerts'],
    queryFn: () => api.alert.runtime({limit:200,offset:0}),
    enabled: has('READ'), retry: 1, staleTime: 20000,
  });
  const activeRules = arr(rules.data).filter(r => r.is_active).length;
  const openAlerts = arr(alerts.data).filter(a => ['ACTIVE','ACKNOWLEDGED'].includes(a.status));
  const critical = openAlerts.filter(a => a.severity === 'CRITICAL').length;
  const sections = [
    { to:'/rules-alerts/alert-engine', icon:Bell, title:'Alerts requiring attention', desc:'See what happened, acknowledge and resolve an issue', emphasis:true },
    { to:'/rules-alerts/notification-engine', icon:MessageSquare, title:'Notifications', desc:'See messages queued for users and delivery information' },
    { to:'/rules-alerts/rule-engine', icon:Settings2, title:'Monitoring rules', desc:'Review existing conditions and configure their response' },
    { to:'/rules-alerts/interlock-engine', icon:ShieldAlert, title:'Interlock & Bypass', desc:'One workspace to see blocking policies and permitted temporary exceptions' },
    { to:'/rules-alerts/audit-trail', icon:History, title:'Activity history', desc:'Review recorded configuration and operational changes' },
  ];
  return <main className="ra-page ra-rules-home">
    <div className="ra-home-hero">
      <div className="ra-eyebrow">OPERATEX / RULES & ALERTS</div>
      <h1>Plant monitoring</h1>
      <p>See issues first. Manage automatic responses only when configuration needs changing.</p>
    </div>
    {!has('READ') && <Alert variant="warning">Your account does not have Rules & Alerts read access. Ask an administrator to assign the relevant permission.</Alert>}
    {(rules.isError || alerts.isError) && <Alert variant="warning">Some information could not be loaded. {rules.isError ? `Rules: ${err(rules.error)}. ` : ''}{alerts.isError ? `Alerts: ${err(alerts.error)}.` : ''}</Alert>}
    <div className="ra-home-stats">
      <div className="ra-home-stat"><span>Alerts needing action</span><strong>{alerts.isLoading?'…':alerts.isError?'—':openAlerts.length}</strong></div>
      <div className="ra-home-stat"><span>Critical alerts</span><strong>{alerts.isLoading?'…':alerts.isError?'—':critical}</strong></div>
      <div className="ra-home-stat"><span>Active monitoring rules</span><strong>{rules.isLoading?'…':rules.isError?'—':activeRules}</strong></div>
    </div>
    <p className="ra-hint">These figures summarize up to 200 loaded records; they are not full plant totals or live PLC clearance.</p>
    <h2 className="ra-home-subtitle">What do you need to do?</h2>
    <div className="ra-home-shortcuts ra-clean-home-grid">
      {sections.map(({to,icon:Icon,title,desc,emphasis}) => <Link key={to} to={to} className={`ra-home-shortcut${emphasis?' ra-clean-primary':''}`}>
        <Icon size={21} aria-hidden="true"/><strong>{title}</strong><small>{desc}</small><ArrowRight size={16} className="ra-clean-arrow" aria-hidden="true"/>
      </Link>)}
    </div>
    <p className="ra-clean-footnote">Rule evaluation, alert creation, notification queueing and machine restrictions remain separate backend responsibilities. A bypass never means verified PLC release.</p>
  </main>;
}
