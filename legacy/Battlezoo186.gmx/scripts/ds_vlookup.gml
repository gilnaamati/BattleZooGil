var grid = argument0 ;
var col_source = string(argument1) ;
var row_source = string(argument2) ;
var col_find = string(argument3) ;
 

var col_s = ds_grid_value_x(grid,0,0,ds_grid_width(grid),0,col_source);

var row_s = ds_grid_value_y(grid,col_s,1,col_s,ds_grid_height(grid),row_source);

var col_f = ds_grid_value_x(grid,0,0,ds_grid_width(grid),0,col_find);

var result = ds_grid_get(grid,col_f,row_s);

return result;