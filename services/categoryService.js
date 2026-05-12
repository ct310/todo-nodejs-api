const { querySql, queryOne } = require('../utils/index');
const { CODE_SUCCESS, CODE_ERROR } = require('../utils/constant');
const boom = require('boom');
const { validationResult } = require('express-validator');



// 获取完整分类结构
async function getFullStructure(){
  try {
    const mainCategories = await querySql(
      `SELECT id, name, type, icon 
       FROM main_categories 
       ORDER BY type, sort_order`
    );
    const subCategories = await querySql(
      `SELECT id, main_id, name, path, icon, meta_type 
       FROM sub_categories`
    );
    return mainCategories.map(main=>({
      id: main.id,
      name: main.name,
      type: main.type,
      icon: main.icon,
      children: subCategories.filter(sub=>sub.main_id===main.id).map(sub=>({
        id: sub.id,
        name: sub.name,
        path: sub.path,
        icon: sub.icon,
        meta_type: sub.meta_type
      }))
    }))
  }catch(error){
    console.error('获取分类失败:', error);
    throw boom.internal('获取分类失败');
  }
}
// 获取分类接口
async function getCategories(req, res){
  try {
    const traumaCategories = [];
    const therapyCategories = [];
    // 获取结构化数据
    const fullData = await getFullStructure();
    fullData.forEach(item => {
      const category = {
        id: item.id,
        name: item.name,
        selected: item.id === 1, // 默认选中第一个
        children: item.children
      };
      // 按类型分组
      if (item.type === 'trauma') {
        traumaCategories.push(category);
      } else {
        therapyCategories.push(category);
      }
    });
    res.json({
      code: CODE_SUCCESS,
      data: {
        hotCategoryParents: traumaCategories,
        selectedCategoryParents: therapyCategories,
        hotCategoryChildren: buildChildrenMap(traumaCategories),
        selectedCategoryChildren: buildChildrenMap(therapyCategories)
      }
    });
  } catch (error) {
    res.status(500).json({
      code: CODE_ERROR,
      msg: '分类数据获取失败'
    });
  }
}
// 构建子分类映射表
function buildChildrenMap(categories) {
  return categories.reduce((acc, curr) => {
    acc[curr.id] = curr.children;
    return acc;
  }, {});
}
//获取子分类详情
function getCategoryDetail(req, res, next) {
  try {
    const { id } = req.params;
    // res.json({id})
    // const {meta_type}=req.query;

    const detailSql =`SELECT s.id, s.name, s.path, s.icon, m.type AS mainType FROM sub_categories s JOIN main_categories m ON s.main_id = m.id WHERE s.id = ?`;

    querySql(detailSql, [id]).then(result => {
      // res.json({result})
      if (!result) {
        return next(boom.notFound('分类不存在'));
      }

      res.json({
        code: CODE_SUCCESS,
        msg: '获取成功',
        data: {
          ...result,
          // relatedArticles: await getRelatedArticles(id) // 获取关联内容
        }
      });
    }).catch(err => {
      console.error('详情查询失败:', err);
      next(boom.internal('获取详情失败'));
    });
  } catch (error) {
    next(boom.internal('服务器错误'));
  }
}
//搜索子分类和分类
async function searchCategories(req, res, next) {
  const { keyword } = req.query;
  const sql=`SELECT id,name,NULL AS parent_id,NULL AS parent_name FROM main_categories WHERE name LIKE ? 
  UNION ALL SELECT sc.id,sc.name,mc.id AS parent_id,mc.name AS parent_name FROM sub_categories sc JOIN main_categories mc ON sc.main_id = mc.id WHERE sc.name LIKE ?`;
  const result=await querySql(sql, [`%${keyword}%`,`%${keyword}%`]);
  res.json({
    code: CODE_SUCCESS,
    msg: '搜索成功',
    data: result
  });

}


module.exports={
    getCategories,
    getCategoryDetail,
    searchCategories
}