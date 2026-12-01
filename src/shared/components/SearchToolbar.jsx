import "./MasterDataEnterprise.css";
import React from 'react';
import {Segmented,SearchBox,Btn} from "../ui/Kit.jsx";
import {RefreshCw,FileText,Download,Play,History} from 'lucide-react';
/* Shared filter + action bar used by Master Data and Planning pages.
   Master pages are unchanged: Execute / Runtime stay hidden unless a page opts in with showExecute / showRuntime.
   statusOptions  -> explicit [{value,label}] tabs
   statusValues   -> raw status strings from the data; builds "All" + one tab per value */
const pretty=v=>String(v).replace(/_/g,' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
export default function SearchToolbar({searchText='',onSearch,status='ALL',onStatusChange,onRefresh,onReport,onExport,onExecute,onRuntime,showStatus=true,showRefresh=true,showReport=true,showExport=true,showExecute=false,showRuntime=false,statusOptions,statusValues,placeholder='Search records...'}){
 const defaults=[{value:'ACTIVE',label:'Active'},{value:'INACTIVE',label:'Inactive'},{value:'SUSPENDED',label:'Suspended'},{value:'ALL',label:'All'}];
 const opts=statusOptions||(statusValues?[{value:'ALL',label:'All'},...statusValues.map(v=>({value:v,label:pretty(v)}))]:defaults);
 return <div className="ox-kit-toolbar"><div className="ox-kit-toolbar__filters">{showStatus&&onStatusChange&&<Segmented options={opts} value={status} onChange={onStatusChange} size="sm"/>}</div><div className="ox-kit-toolbar__right"><SearchBox value={searchText} onChange={onSearch||(()=>{})} placeholder={placeholder}/>
 {showRefresh&&onRefresh&&<Btn onClick={onRefresh} aria-label="Refresh"><RefreshCw size={15}/></Btn>}
 {showExecute&&onExecute&&<Btn onClick={onExecute} icon={<Play size={15}/>}>Execute</Btn>}
 {showRuntime&&onRuntime&&<Btn onClick={onRuntime} icon={<History size={15}/>}>Runtime</Btn>}
 {showReport&&onReport&&<Btn onClick={onReport} icon={<FileText size={15}/>}>Report</Btn>}
 {showExport&&onExport&&<Btn onClick={onExport} icon={<Download size={15}/>}>Export</Btn>}</div></div>;
}
