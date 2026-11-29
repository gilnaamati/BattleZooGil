var angle_1 = argument0
var angle_2 = argument1

var angle_ = dot_product(lengthdir_x(1, angle_2), lengthdir_y(1, angle_2), lengthdir_x(1, angle_1), lengthdir_y(1, angle_1))
var angle_p = dot_product(lengthdir_x(1, angle_2), lengthdir_y(1, angle_2), lengthdir_x(1, angle_1 + 90), lengthdir_y(1,angle_1 + 90))

var m = 0;

if angle_p > 0
{
m = 1;
}
else
{
m = -1;
}

var n =(90 - angle_ * 90) * m
return n;