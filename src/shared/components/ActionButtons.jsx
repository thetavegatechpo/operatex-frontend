import React from 'react';
import {IconBtn} from "../ui/Kit.jsx";
import {SquarePen,Trash2,Play,History,FileChartColumn,Download} from 'lucide-react';
export default function ActionButtons({showEdit=true,showDelete=true,showExecute=false,showRuntime=false,showReport=false,showExport=false,onEdit,onDelete,onExecute,onRuntime,onReport,onExport}) {
 return <div className="kit-rowact">
 {showEdit&&<IconBtn title="Edit" onClick={onEdit}><SquarePen size={15}/></IconBtn>}
 {showDelete&&<IconBtn title="Delete" tone="danger" onClick={onDelete}><Trash2 size={15}/></IconBtn>}
 {showExecute&&<IconBtn title="Execute" onClick={onExecute}><Play size={15}/></IconBtn>}
 {showRuntime&&<IconBtn title="Runtime" onClick={onRuntime}><History size={15}/></IconBtn>}
 {showReport&&<IconBtn title="Report" onClick={onReport}><FileChartColumn size={15}/></IconBtn>}
 {showExport&&<IconBtn title="Export" onClick={onExport}><Download size={15}/></IconBtn>}
 </div>;
}
