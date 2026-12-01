import React from 'react';
import {Confirm} from "../ui/Kit.jsx";
export default function ConfirmDeleteModal({show,title='Delete Record',message='Are you sure you want to delete this record?',deleting=false,deleteText='Delete',onClose,onDelete}){
 return <Confirm show={show} title={title} text={message} confirmText={deleting?'Deleting...':deleteText} onCancel={onClose} onConfirm={deleting?undefined:onDelete}/>;
}
