var id_number = argument0
var team = real(argument1);
var xx = real(argument2);
var yy = real(argument3);
var a = real(argument4);
var s = real(argument5);
var data_index = argument6;

var grid = global.bullet_grid;
var name = ds_vlookup(grid,"id_number",id_number,"name");

var bullet_type = string(ds_vlookup(grid,"name",name,"type"));

if bullet_type = "bullet" {bullet_object = obj_u_bullet_01}
if bullet_type = "laser"  {bullet_object = obj_laser}
if bullet_type = "bomb" {bullet_object = obj_missile};
if bullet_type = "missile" {bullet_object = obj_missile};

var new_bullet = instance_create(xx,yy,bullet_object);   
 
//get_vars_bullet(new_bullet,name); 
//init_structure(new_bullet);
new_bullet.team = team;
//new_bullet.is_replay = true;

new_bullet.data_index = data_index;

get_vars_bullet(new_bullet,name);

new_bullet.direction = a;
new_bullet.image_angle = a;
new_bullet.speed = s;
new_bullet.image_xscale = 0.5;
new_bullet.image_yscale = 0.5;
new_bullet.source = instance_nearest(xx,yy,obj_u_ship_01)