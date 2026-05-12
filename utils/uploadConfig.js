const multer=require('multer');
const path = require('path');
const fs = require("fs");
//文件类型白名单
const ALLOWED_MIME_TYPES = [
    'image/jpeg', 
    'image/png', 
    'application/pdf'
  ];
const uploadDir = path.join(__dirname, "../uploads");
// if (!fs.existsSync(uploadDir)) {
//     fs.mkdirSync(uploadDir, { recursive: true }); // recursive: true 递归创建目录
// }
const storage=multer.diskStorage({
    destination(req,file,cb){
        cb(null,uploadDir);// 保存上传的文件的路径
    },
    filename(req,file,cb){
        
        const ext = path.extname(file.originalname);
        const filename = `cert-${Date.now()}${ext}`;
        //保存上传的文件名称
        cb(null,filename);
    }
});
//配置给multer对象
const upload=multer({
    storage:storage,
    fileFilter:(req, file, cb) => {
        if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('仅支持JPEG/PNG图片或PDF文件'), false);
        }
      },
      limits: {
        fileSize: 5 * 1024 * 1024 ,// 限制5MB
        files: 5 // 最多允许5个文件
      }
});
module.exports=upload
