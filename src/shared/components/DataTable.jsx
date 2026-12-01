import "./MasterDataEnterprise.css";
import React from 'react';
import {Grid} from "../ui/Kit.jsx";
export default function DataTable({columns=[],data=[],loading=false,renderActions,emptyMessage='No records found',paginate=true}){
 const mapped=columns.map(col=>({...col,render:col.render ? row=>col.render(row,data.indexOf(row)):undefined}));
 return <div className="ox-kit-table"><Grid columns={mapped} rows={data} loading={loading} empty={emptyMessage} actions={renderActions}/></div>;
}
